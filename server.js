// Import required modules
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const twilio = require('twilio'); // Import Twilio
const fs = require('fs');
const bodyParser = require('body-parser');
require('dotenv').config(); // Load environment variables from .env file

const app = express();
const port = 3000;

app.use(express.json()); // Middleware to parse JSON

// Configure middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname))); // Serve static files from the project root

// Set up session management
app.use(session({
    secret: 'your_secret_key', // Change this to a random secret key
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false } // Set secure: true in production with HTTPS
}));

// Set up MySQL connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root', // replace with your MySQL username
    password: 'balaji900', // replace with your MySQL password
    database: 'iot_db' // replace with your database name
});

// Connect to MySQL
db.connect(err => {
    if (err) {
        console.error('MySQL connection failed:', err);
        return;
    }
    console.log('MySQL Connected...');
});

// Initialize Twilio client
const accountSid = 'AC38729eaf6085fad62f2e90b227793552'; // Replace with your Twilio Account SID
const authToken = 'f22147268ad7a71d1263306fb7cf0376'; // Replace with your Twilio Auth Token
const client = new twilio(accountSid, authToken); // Initialize the Twilio client

// Middleware to check if the user is logged in
function checkAuth(req, res, next) {
    if (req.session.user) {
        console.log('User is logged in:', req.session.user);
        next(); // User is authenticated
    } else {
        res.redirect('/login.html'); // Redirect to login if not authenticated
    }
}

// Serve login page
app.get('/login.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'login.html')); // Serve login.html
});

// Serve sign-in page
app.get('/signin.html', (req, res) => {
    res.sendFile(path.join(__dirname, 'signin.html')); // Serve signin.html
});

//Main function
app.post('/login', (req, res) => {
    const { username, password } = req.body; // Extract username and password from the body

    // Admin credentials
    const adminUsername = 'Balaji A';
    const adminPassword = 'balajia@karunya.edu.in';

    // Check for admin credentials
    if (username === adminUsername && password === adminPassword) {
        req.session.user = { username: adminUsername, role: 'admin' };
        return res.redirect('/admin-access/admin.html');
    }

    const query = 'SELECT * FROM users WHERE username = ? AND password = ?';

    // Check if the user exists in the database
    db.query(query, [username, password], (err, results) => {
        if (err) {
            console.error('Database error:', err);
            return res.status(500).send('Internal Server Error');
        }

        if (results.length > 0) {
            const user = results[0];

            // Check if the user is blocked
            if (user.blocked === 1) {
                return res.send(`
                    <html>
                        <head>
                            <style>
                                body {
                                    background-image: url('/Users/balajia/Documents/IOTS Project/images/blocked.jpg');
                                    background-size: cover;
                                    font-family: Arial, sans-serif;
                                    text-align: center;
                                    color: white;
                                    display: flex;
                                    justify-content: center;
                                    align-items: center;
                                    height: 100vh;
                                    margin: 0;
                                }
                                .message-container {
                                    background-color: rgba(0, 0, 0, 0.5);
                                    padding: 20px;
                                    border-radius: 10px;
                                }
                            </style>
                        </head>
                        <body>
                            <div class="message-container">
                                <h1>Account Blocked</h1>
                                <p>Your account is blocked. Please contact admin for assistance.</p>
                            </div>
                        </body>
                    </html>
                `);
            }

            // User exists and is not blocked, store user in session
            req.session.user = user;

            // Redirect to index.html for normal users
            return res.redirect('/index.html');
        } else {
            // Invalid credentials, prompt for sign-up
            return res.send(`
                <html>
                    <head>
                        <style>
                            body {
                                font-family: Arial, sans-serif;
                                text-align: center;
                                color: white;
                                display: flex;
                                justify-content: center;
                                align-items: center;
                                height: 100vh;
                                margin: 0;
                            }
                            .message-container {
                                background-color: rgba(0, 0, 0, 0.5);
                                padding: 20px;
                                border-radius: 10px;
                            }
                        </style>
                    </head>
                    <body>
                        <div class="message-container">
                            <h1>Invalid Credentials</h1>
                            <p>Invalid credentials! If you don't have an account, you can <a href="/signin.html" style="color: #f0e68c;">Sign Up</a>.</p>
                        </div>
                    </body>
                </html>
            `);
        }
    });
});

app.post('/signin', (req, res) => {
    const { username, password } = req.body; // Extract username and password

    // Insert logic to save the new user to the database
    const insertQuery = 'INSERT INTO users (username, password) VALUES (?, ?)';
    
    db.query(insertQuery, [username, password], (err, results) => {
        if (err) {
            return res.status(500).send('Error saving user: ' + err);
        }
        return res.send('Sign-up successful! You can <a href="/login.html">log in</a> now.');
    });
});

// Endpoint to fetch device data
app.get('/api/device-data', (req, res) => {
    const query = 'SELECT device_id, data, timestamp FROM devices';
    db.query(query, (err, results) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(results);
    });
});

// Endpoint to get Smart Door Lock data
app.get('/api/smart-door-lock-data', checkAuth, (req, res) => {
    const query = 'SELECT * FROM smart_devices WHERE device_id = ?'; // Modify based on your actual database structure
    db.query(query, ['smart-door-lock'], (err, results) => {
        if (err) {
            console.error('Error fetching Smart Door Lock data:', err);
            return res.status(500).send('Error fetching device data.');
        }
        console.log('Fetched Smart Door Lock data:', results);
        res.json(results[0]); // Return the first result as JSON
    });
});

// Endpoint to send an alert using Twilio
app.post('/api/send-alert', (req, res) => {
    const { message, phone } = req.body;  // Get the message and phone number from the request body

    // Validate input
    if (!message || !phone) {
        return res.status(400).json({ error: 'Message and phone number are required' });
    }

    // Send the message via Twilio
    client.messages
        .create({
            body: 'Hey, there is an Unauthorized access seen', // The message body
            from: '+12096466322',  // Your Twilio phone number (the sender)
            to: '+919360318228'  // The recipient's phone number
        })
        .then((message) => {
            console.log(`Message sent: ${message.sid}`);
            res.json({ response: 'Message sent successfully' });
        })
        .catch((error) => {
            console.error('Error sending message:', error);
            res.status(500).json({ error: 'Failed to send message' });
        });
});

// Endpoint to download Smart Door Lock data as CSV
app.get('/api/download-smart-door-lock-data', checkAuth, (req, res) => {
    const query = 'SELECT * FROM smart_devices WHERE device_id = ?';
    db.query(query, ['smart-door-lock'], (err, results) => {
        if (err) {
            console.error('Error fetching Smart Door Lock data:', err);
            return res.status(500).send('Error fetching device data.');
        }

        if (results.length === 0) {
            return res.status(404).send('No data found for the smart door lock.');
        }

        // Convert results to CSV format
        const csvRows = [];
        const headers = Object.keys(results[0]);
        csvRows.push(headers.join(',')); // Add headers

        results.forEach(row => {
            const values = headers.map(header => JSON.stringify(row[header])); // JSON stringify for CSV
            csvRows.push(values.join(','));
        });

        const csvString = csvRows.join('\n');
        res.header('Content-Type', 'text/csv');
        res.attachment('smart_door_lock_data.csv');
        res.send(csvString); // Send CSV data
    });
});

// Route to fetch logged-in users
app.get('/api/logged-in-users', (req, res) => {
    const query = 'SELECT id, username, blocked FROM users'; // Modify to match your schema
    db.query(query, (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(results);
    });
});

// Route to block a user
app.post('/api/block-user', (req, res) => {
    const { userId } = req.body;
    const query = 'UPDATE users SET blocked = 1 WHERE id = ?';
    
    db.query(query, [userId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'User blocked successfully.' });
    });
});

// Route to unblock a user
app.post('/api/unblock-user', (req, res) => {
    const { userId } = req.body;
    const query = 'UPDATE users SET blocked = 0 WHERE id = ?';
    
    db.query(query, [userId], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: 'User unblocked successfully.' });
    });
});

app.post('/api/ask-ai', async (req, res) => {
    const { query } = req.body;

    if (!query) {
        return res.status(400).json({ error: 'Query is required' });
    }

    try {
        // Using chat completions (for GPT-3.5/4)
        const aiResponse = await openai.chat.completions.create({
            model: 'gpt-3.5-turbo', // You can use 'gpt-4' or other models if required
            messages: [{ role: 'user', content: query }],
        });

        res.json({ response: aiResponse.choices[0].message.content.trim() });
    } catch (error) {
        console.error('Error with OpenAI API:', error);
        res.status(500).json({ error: 'Failed to fetch AI response' });
    }
});

// Start the server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});