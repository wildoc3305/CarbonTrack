try:
    print("Step 1: Starting...")
    import pandas as pd
    import numpy as np
    print("Step 2: Imports OK")

    np.random.seed(42)
    dates = pd.date_range("2024-01-01", periods=90*24, freq="h")
    servers = [f"Server_{i}" for i in range(1, 6)]
    print(f"Step 3: Will generate {len(dates) * len(servers)} rows...")

    rows = []
    for i, ts in enumerate(dates):
        for s in servers:
            base = np.random.uniform(100, 200)
            noise = np.random.normal(0, base * 0.05)
            rows.append({
                "Timestamp": ts,
                "Server_ID": s,
                "Power_Usage_Watts": round(base + noise, 2)
            })
        if i % 500 == 0:
            print(f"Progress: {i}/{len(dates)}...")

    print("Step 4: Building DataFrame...")
    df = pd.DataFrame(rows)
    print(f"Step 5: Saving {len(df)} rows to CSV...")
    df.to_csv("carbon_footprint_raw_dataset_1.csv", index=False)
    print("DONE! File saved successfully.")

except Exception as e:
    print(f"ERROR: {e}")
    import traceback
    traceback.print_exc()