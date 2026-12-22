"""The study behind the portfolio-lab figure, month by month, from a checkout of github.com/AndreiCiubara/portfolio-lab.

    pip install -e ~/portfolio-lab && python tools/portfolio_data.py ~/portfolio-lab

Every backtest is run again; nothing is copied from the results in the repository.
"""

import sys
from pathlib import Path

import numpy as np

sys.path[:0] = [str(Path(sys.argv[1]).expanduser() / "scripts"), str(Path(__file__).resolve().parent)]
from pack import pack  # noqa: E402
from run_study import COST_BPS, SHORT, WINDOW, results_table, run_backtests  # noqa: E402

from portfolio_lab.data import INDUSTRIES, INDUSTRY_NAMES, load_industries  # noqa: E402
from portfolio_lab.estimators import ledoit_wolf  # noqa: E402
from portfolio_lab.optimize import efficient_frontier  # noqa: E402

LINES = ["Equal weight (1/N)", "Min variance (Ledoit-Wolf)", "Risk parity (ERC)", "Max Sharpe (historical means)", "Black-Litterman + momentum view"]
MARKET = "Market (cap-weighted)"
EVERY, POINTS = 3, 17  # a frontier every three months, seventeen portfolios on each

df = load_industries()
results = run_backtests(df)
summary, _ = results_table(df, results)
months = results[LINES[0]].returns.index
wealth = [np.log10((1 + results[name].returns).cumprod()) for name in LINES] + [np.log10((1 + df["Mkt"].loc[months]).cumprod())]
weights = np.array([results[name].weights.to_numpy().T for name in LINES])

pairs = np.triu_indices(len(INDUSTRIES), 1)
mean, vol, corr, frontier, mix = [], [], [], [], []
for k in range(len(months)):
    past = df.iloc[k : k + WINDOW]
    cov, _ = ledoit_wolf(past[INDUSTRIES])
    cov, mu = np.asarray(cov) * 12, past[INDUSTRIES].sub(past["RF"], axis=0).mean().to_numpy() * 12
    sd = np.sqrt(np.diag(cov))
    mean.append(mu)
    vol.append(sd)
    corr.append((cov / np.outer(sd, sd))[pairs])
    if k % EVERY == 0 or k == len(months) - 1:
        curve = efficient_frontier(mu, cov, POINTS)
        frontier.append([curve.volatilities, curve.returns])
        mix.append(curve.weights.T)

meta = {
    "start": str(months[0]), "months": len(months), "every": EVERY, "cost": COST_BPS, "window": WINDOW,
    "industries": [INDUSTRY_NAMES[i] for i in INDUSTRIES], "strategies": [SHORT[n] for n in [*LINES, MARKET]],
    "stats": [[round(float(summary.loc[n, c]), 4) for c in ["CAGR", "Volatility", "Sharpe", "Max drawdown"]] + [round(float(10 ** w.iloc[-1]), 2)] for n, w in zip([*LINES, MARKET], wealth)],
}
at = np.moveaxis
pack(Path(__file__).resolve().parent.parent / "assets/data/portfolio.bin.gz", meta, {
    "wealth": (np.array(wealth), 1e-4), "weights": (weights, 1 / 250), "mean": (np.array(mean).T, 2e-4), "vol": (np.array(vol).T, 2e-4), "corr": (np.array(corr).T, 1 / 250),
    "frontier": (at(np.array(frontier), 0, -1), 2e-4), "mix": (at(np.array(mix), 0, -1), 1 / 100),
})
print(meta["stats"], [round(10 ** w.iloc[-1]) for w in wealth])
