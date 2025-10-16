from selenium import webdriver
from selenium.webdriver.common.by import By
import time

driver = webdriver.Chrome()

try:
    driver.get("http://localhost:3000/login.html")
    username_input = driver.find_element(By.NAME, "username")
    password_input = driver.find_element(By.NAME, "password")
    login_button = driver.find_element(By.XPATH, "//button[@type='submit']")

    username_input.send_keys("Balaji")
    password_input.send_keys("balaji@karunya")

    login_button.click()

    time.sleep(3)

    driver.get("http://localhost:3000/device-details.html")
    assert "Device Data" in driver.page_source
    print("Testcase 3")
    print("Session persistence confirmed.")

except Exception as e:
    print(f"An error occurred: {e}")

finally:
    driver.quit()
