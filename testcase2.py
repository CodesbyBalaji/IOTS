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

    assert "index.html" in driver.current_url
    print("Testcase 2")
    print("Regular user login successful.")

except Exception as e:
    print(f"An error occurred: Invalid Credentials")

finally:
    driver.quit()
