const express = require("express");
const app = express();
const PORT = process.env.PORT_ONE || 8080;
const mongoose = require("mongoose");
const User = require("./User");
const jwt = require("jsonwebtoken");

app.use(express.json());

// Updated MongoDB connection
const connectDB = async () => {
    const maxRetries = 5;
    let currentRetry = 0;
    
    const attemptConnection = async () => {
        try {
            await mongoose.connect("mongodb://127.0.0.1:27017/auth-service", {
                useNewUrlParser: true,
                useUnifiedTopology: true,
                serverSelectionTimeoutMS: 5000,
            });
            console.log(`✓ Auth-Service DB Connected Successfully`);
        } catch (error) {
            currentRetry++;
            console.error(`✗ MongoDB connection attempt ${currentRetry}/${maxRetries} failed`);
            
            if (currentRetry < maxRetries) {
                console.log(`Retrying in 3 seconds...`);
                await new Promise(resolve => setTimeout(resolve, 3000));
                return attemptConnection();
            } else {
                console.error("\n❌ Could not connect to MongoDB after multiple attempts");
                console.error("\nPlease ensure MongoDB is running:");
                console.error("  1. Open new PowerShell window");
                console.error("  2. Run: mongod --dbpath C:\\data\\db");
                console.error("  3. Keep that window open");
                console.error("  4. Restart this application\n");
                process.exit(1);
            }
        }
    };
    
    await attemptConnection();
};

// Handle mongoose connection events
mongoose.connection.on('error', (err) => {
    console.error('MongoDB connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
    console.log('MongoDB disconnected');
});

connectDB();

// Fixed: Added proper error handling
app.post("/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Validate input
        if (!email || !password) {
            return res.status(400).json({ message: "Email and password are required" });
        }

        const user = await User.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User doesn't exist" });
        }

        if (password !== user.password) {
            return res.status(401).json({ message: "Password Incorrect" });
        }

        const payload = {
            email,
            name: user.name
        };

        // Fixed: Use promisify or async version
        const token = jwt.sign(payload, process.env.JWT_SECRET || "secret", { expiresIn: "1h" });
        return res.json({ token: token });

    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.post("/auth/register", async (req, res) => {
    try {
        const { email, password, name } = req.body;

        // Validate input
        if (!email || !password || !name) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const userExists = await User.findOne({ email });
        if (userExists) {
            return res.status(409).json({ message: "User already exists" });
        }

        const newUser = new User({
            email,
            name,
            password, // Note: In production, use bcrypt to hash passwords
        });

        await newUser.save();
        return res.status(201).json(newUser);

    } catch (error) {
        console.error("Registration error:", error);
        return res.status(500).json({ message: "Server error", error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`Auth-Service at ${PORT}`);
});
