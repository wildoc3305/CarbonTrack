import traceback

def test_imports():
    print("Testing mock_data endpoints...")
    import mock_data
    print("load_data:", len(mock_data.load_data()))
    try:
        fc = mock_data.get_forecast()
        print("get_forecast length:", len(fc))
    except Exception as e:
        traceback.print_exc()
        
    try:
        mock_data.generate_live_readings()
        l_fc = mock_data.get_live_forecast()
        print("get_live_forecast length:", len(l_fc))
    except Exception as e:
        traceback.print_exc()

    print("Testing main endpoints...")
    import main
    try:
        acc = main.test_model()
        print("test_model return:", list(acc.keys()))
    except Exception as e:
        traceback.print_exc()

    try:
        m2 = main.test_model_v2()
        print("test_model_v2:", list(m2.keys()))
    except Exception as e:
        traceback.print_exc()

    try:
        m3 = main.test_model_v3()
        print("test_model_v3:", list(m3.keys()))
    except Exception as e:
        traceback.print_exc()
        
    try:
        acc_full = main.model_accuracy(None)
        print("model_accuracy:", list(acc_full.keys()))
    except Exception as e:
        traceback.print_exc()

if __name__ == '__main__':
    test_imports()
