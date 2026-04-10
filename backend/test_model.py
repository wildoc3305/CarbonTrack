print("Script started...")

import pandas as pd
import numpy as np
print("Imports OK")

from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
print("Sklearn imports OK")

# Load your data
print("Loading CSV...")
df = pd.read_csv("carbon_footprint_raw_dataset_1.csv")
print(f"CSV loaded: {len(df)} rows, columns: {list(df.columns)}")

df['Timestamp'] = pd.to_datetime(df['Timestamp'])
df['co2_kg'] = (df['Power_Usage_Watts'] / 1000) * 0.82

daily = df.groupby(df['Timestamp'].dt.date)['co2_kg'].sum().reset_index()
daily.columns = ['date', 'co2_kg']
daily['day_num'] = range(len(daily))
print(f"Daily data: {len(daily)} days")

X = np.array(daily['day_num']).reshape(-1, 1)
y = np.array(daily['co2_kg'])

X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Use Random Forest as the main model
model = RandomForestRegressor(n_estimators=100, random_state=42)
model.fit(X_train, y_train)
preds = model.predict(X_test)

print(f"R² Score:  {r2_score(y_test, preds):.3f}   (1.0 = perfect, <0.7 = poor)")
print(f"MAE:       {mean_absolute_error(y_test, preds):.4f} kg CO2")
print("Done!")