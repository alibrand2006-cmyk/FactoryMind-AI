from sklearn.pipeline import Pipeline
from sklearn.compose import ColumnTransformer
from sklearn.preprocessing import (
    StandardScaler,
    OneHotEncoder,
    FunctionTransformer
)

from src.feature_engineering import add_engineered_features


NUMERICAL_FEATURES = [
    "Air temperature [K]",
    "Process temperature [K]",
    "Rotational speed [rpm]",
    "Torque [Nm]",
    "Tool wear [min]",
    "Temperature Difference",
    "Mechanical Power",
    "Wear x Torque"
]


def build_preprocessor():

    transformer = ColumnTransformer(
        transformers=[
            (
                "numerical",
                StandardScaler(),
                NUMERICAL_FEATURES
            ),
            (
                "categorical",
                OneHotEncoder(
                    categories=[["L", "M", "H"]],
                    handle_unknown="error",
                    sparse_output=False
                ),
                ["Type"]
            )
        ],
        remainder="drop"
    )

    return Pipeline([
        (
            "feature_engineering",
            FunctionTransformer(
                add_engineered_features,
                validate=False
            )
        ),
        ("transform", transformer)
    ])