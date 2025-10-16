from selenium import webdriver
from selenium.webdriver.common.by import By
import time

# Initialize the Chrome WebDriver
driver = webdriver.Chrome()

try:
    # Open the login page
    driver.get("http://localhost:3000/login.html")

    # Locate username, password fields, and login button
    username_input = driver.find_element(By.NAME, "username")
    password_input = driver.find_element(By.NAME, "password")
    login_button = driver.find_element(By.XPATH, "//button[@type='submit']")

    # Input valid admin credentials
    username_input.send_keys("Balaji A")
    password_input.send_keys("balajia@karunya.edu.in")

    # Click the login button
    login_button.click()

    # Wait for the page to load
    time.sleep(3)

    # Verify redirection to admin page
    assert "admin.html" in driver.current_url
    print("Testcase 1")
    print("Admin login successful.")

except Exception as e:
    print(f"An error occurred: {e}")

finally:
    driver.quit()
