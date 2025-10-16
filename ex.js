// Import required modules
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const path = require('path');
const session = require('express-session');
const twilio = require('twilio'); // Import Twilio
require('dotenv').config(); // Load environment variables from .env file

const app = express();
const port = 3000;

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

// Serve index page (protected route)
app.get('/index.html', checkAuth, (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html')); // Serve index.html
});

// Handle login
app.post('/login', (req, res) => {
    const { username, password } = req.body;
    const query = 'SELECT * FROM users WHERE username = ? AND password = ?';

    db.query(query, [username, password], (err, results) => {
        if (err) throw err;
        if (results.length > 0) {
            req.session.user = results[0]; // Store user in session
            if (results[0].isAdmin) {
                res.redirect('/admin.html'); // Redirect to admin.html if user is admin
            } else {
                res.redirect('/index.html'); // Redirect to index.html for regular users
            }
        } else {
            res.send('Invalid credentials! <a href="/login.html">Try again</a>');
        }
    });
});

// Handle sign-in
app.post('/signin', (req, res) => {
    const { username, password } = req.body;

    // Check if the username already exists
    const checkQuery = 'SELECT * FROM users WHERE username = ?';

    db.query(checkQuery, [username], (err, results) => {
        if (err) {
            console.error('Error checking user:', err);
            return res.send('Sign-in failed! <a href="/signin.html">Try again</a>');
        }

        if (results.length > 0) {
            // Username already exists
            return res.send('Username already exists! <a href="/signin.html">Try again</a>');
        }

        // If username does not exist, proceed to insert
        const insertQuery = 'INSERT INTO users (username, password) VALUES (?, ?)';
        
        db.query(insertQuery, [username, password], (err, results) => {
            if (err) {
                console.error('Error inserting user:', err);
                res.send('Sign-in failed! <a href="/signin.html">Try again</a>');
            } else {
                res.redirect('/login.html'); // Redirect to login after successful sign-in
            }
        });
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
            to: phone  // The recipient's phone number (provided in request)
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

// API to get user information
app.get('/api/user-info', (req, res) => {
    if (req.session.user) {
        res.json({ username: req.session.user.username, isAdmin: req.session.user.isAdmin });
    } else {
        res.json({ isAdmin: false });
    }
});

// Start the server
app.listen(port, () => {
    console.log(`Server running at http://localhost:${port}`);
});
