import serial
import mysql.connector
import time  # Import time module for delays

# Database connection configuration
db_config = {
    'host': 'localhost',
    'user': 'root',  # MySQL username
    'password': 'balaji900',  # MySQL password
    'database': 'iot_db'  # Database name
}

# Connect to MySQL database
try:
    db_connection = mysql.connector.connect(**db_config)
    cursor = db_connection.cursor()
    print("Connected to the database.")
except mysql.connector.Error as err:
    print(f"Database connection error: {err}")
    exit(1)

# Connect to the Arduino
arduino_port = '/dev/tty.usbmodem101'  # Change to your Arduino port
baud_rate = 9600
try:
    ser = serial.Serial(arduino_port, baud_rate)
    print("Connected to Arduino.")
except serial.SerialException as e:
    print(f"Arduino connection error: {e}")
    exit(1)

# Define the list of authorized UIDs
authorized_uids = [
    "253 108 126 102"
]

# Flag to track door status
door_opened = False

# Main loop to read data from Arduino and store it in the database
try:
    while True:
        uid = None  # Initialize uid variable
        door_status = None  # Initialize door_status variable

        if ser.in_waiting > 0:
            line = ser.readline().decode('utf-8').strip()  # Read a line from Arduino
            print(f"Received: {line}")

            # Check for the "Please scan your RFID" message
            if "Please scan your RFID" in line:
                continue  # Wait for RFID to be scanned

            # Check for authorized access
            if "Authorized access" in line:
                door_status = "Opened"
                door_opened = True  # Set the flag to indicate the door is opened
                time.sleep(2)  # Add a delay to simulate the door being opened
            elif "Access denied" in line:
                door_status = "Denied"
                door_opened = False  # Reset the flag
            elif "The door has been closed." in line:
                if door_opened:  # Only process if the door was previously opened
                    door_status = "Closed"
                    door_opened = False  # Reset the flag
            else:
                # Parse the UID received
                if "UID:" in line:
                    uid = line.split(': ')[1].strip()
                    print(f"Scanning UID: {uid}")

                    # Check if the scanned UID is in the authorized list
                    if uid in authorized_uids:
                        print("UID is authorized.")
                        door_status = "Opened"
                    else:
                        print("UID is not authorized.")
                        door_status = "Denied"
                    print(f"Door Status: {door_status}")

            # Prepare SQL insert statement for door status if uid and door_status are valid
            if uid and door_status:
                sql = "INSERT INTO devices (device_id, data, timestamp) VALUES (%s, %s, NOW())"
                data = (uid, door_status)
                cursor.execute(sql, data)
                db_connection.commit()  # Commit changes to the database
                print("Data inserted into database.")

except KeyboardInterrupt:
    print("Stopping the data logging.")

finally:
    # Clean up
    cursor.close()
    db_connection.close()
    ser.close()
    print("Connections closed.")
