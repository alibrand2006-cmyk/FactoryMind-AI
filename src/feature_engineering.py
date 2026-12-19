import numpy as np
import pandas as pd


def add_engineered_features(data: pd.DataFrame) -> pd.DataFrame:
    result = data.copy()

    result["Temperature Difference"] = (
        result["Process temperature [K]"]
        - result["Air temperature [K]"]
    )

    result["Mechanical Power"] = (
        2 * np.pi
        * result["Rotational speed [rpm]"]
        * result["Torque [Nm]"] / 60
    )

    result["Wear x Torque"] = (
        result["Tool wear [min]"]
        * result["Torque [Nm]"]
    )

    return result