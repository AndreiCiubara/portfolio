"""The forecasts behind the vol-lab figure, day by day, from a checkout of github.com/AndreiCiubara/vol-lab.

    pip install -e ~/vol-lab && python tools/vol_data.py ~/vol-lab

The rolling-origin backtest is run again; the figure computes losses, value-at-risk breaches and densities from it.
"""

import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path[:0] = [str(Path(sys.argv[1]).expanduser() / "scripts"), str(Path(__file__).resolve().parent)]
from pack import pack  # noqa: E402
from run_study import MODELS, REFIT, START  # noqa: E402

from vol_lab.backtest import rolling_origin  # noqa: E402
from vol_lab.data import load_sp500, model_frame  # noqa: E402
from vol_lab.evaluation import model_confidence_set, qlike  # noqa: E402

NAMES = {"GJR-GARCH(1,1)-t": "GJR-GARCH-t", "GARCH(1,1)": "GARCH", "GARCH(1,1)-t": "GARCH-t", "EWMA (RiskMetrics)": "RiskMetrics", "Rolling 63d": "Rolling 63 days"}
ORDER = ["GJR-GARCH(1,1)-t", "HAR", "log-HAR", "GARCH(1,1)", "GARCH(1,1)-t", "EWMA (RiskMetrics)", "Rolling 63d"]

frame = model_frame(load_sp500())
models = sorted(MODELS, key=lambda m: ORDER.index(m.name))
test = rolling_origin(frame, models, start=START, refit_every=REFIT)
ret = test.data["ret"].to_numpy()
losses = np.array([qlike(test.variance[m].to_numpy(), ret**2) for m in ORDER])
quantile = -test.var[0.01].to_numpy().T / np.sqrt(test.variance.to_numpy().T)
at = np.arange(0, len(ret), REFIT)
first = int(frame.index.searchsorted(test.data.index[0]))
nu = [[m.fit(frame.iloc[: first + k]).nu or 0 if hasattr(m, "dist") else 0 for k in at] for m in models]

keep = model_confidence_set(pd.DataFrame(losses.T, columns=ORDER, index=test.data.index), alpha=0.10, reps=2000, seed=0).pvalues
meta = {
    "from": str(test.data.index[0].date()), "every": REFIT, "models": [NAMES.get(m, m) for m in ORDER],
    "loss": [round(float(x), 4) for x in losses.mean(1)], "hits": [int(h) for h in test.hits(0.01).sum()], "mcs": [round(float(keep[m]), 3) for m in ORDER],
}
print(meta)
pack(Path(__file__).resolve().parent.parent / "assets/data/vol.bin.gz", meta, {
    "day": ((test.data.index - test.data.index[0]).days.to_numpy()[None], 1), "ret": (ret[None], 0.002),
    "logvar": (np.log(test.variance.to_numpy().T), 5e-4), "quantile": (quantile[:, at], 5e-4), "nu": (np.array(nu), 0.01),
})
