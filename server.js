// require("dotenv").config();
// const express = require("express");
// const mongoose = require("mongoose");
// const cors = require("cors");
// const bcrypt = require("bcryptjs");
// const jwt = require("jsonwebtoken");

// const app = express();
// app.use(express.json());
// app.use(cors());

// // Connect to MongoDB
// mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
//   .then(() => console.log("✅ MongoDB Connected"))
//   .catch(err => console.log(err));

// // User model
// const User = mongoose.model("User", {
//   name: String,
//   email: String,
//   password: String
// });

// // Register
// app.post("/register", async (req, res) => {
//   const { name, email, password } = req.body;
//   const hash = await bcrypt.hash(password, 10);
//   await User.create({ name, email, password: hash });
//   res.send({ message: "User registered" });
// });

// // Login
// app.post("/login", async (req, res) => {
//   const { email, password } = req.body;
//   const user = await User.findOne({ email });
//   if (!user) return res.status(400).send({ error: "User not found" });

//   const match = await bcrypt.compare(password, user.password);
//   if (!match) return res.status(400).send({ error: "Invalid password" });

//   const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
//   res.send({ token });
// });

// // Profile
// app.get("/profile", async (req, res) => {
//   const token = req.headers.authorization;
//   try {
//     const decoded = jwt.verify(token, process.env.JWT_SECRET);
//     const user = await User.findById(decoded.id);
//     res.send(user);
//   } catch (err) {
//     res.status(401).send({ error: "Invalid token" });
//   }
// });

// app.listen(process.env.PORT, () => console.log(`http://localhost:${process.env.PORT}`));

require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
app.use(express.json());

// Enable CORS for your frontend URL or allow all during development
app.use(
  cors({
    origin: process.env.CLIENT_URL || "*",
    credentials: true,
  })
);

// Connect to MongoDB
mongoose
  .connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("✅ MongoDB Connected"))
  .catch((err) => console.error(err));

// User Schema & Model
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  github: String,
  skills: [String],
  projects: [
    {
      title: String,
      description: String,
      link: String,
    },
  ],
});
const User = mongoose.model("User", userSchema);

// Middleware to verify JWT token
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: "No token provided" });

  // Bearer token format
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid token" });
  }
}

// Register route
app.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ error: "Email already registered" });

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      github: "",
      skills: [],
      projects: [],
    });

    res.json({ message: "User registered", id: user._id });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Login route
app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user by email
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ error: "User not found" });

    // Check password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword)
      return res.status(400).json({ error: "Invalid password" });

    // Generate JWT token
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });

    res.json({ token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Get user profile
app.get("/profile", authMiddleware, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select("-password -__v");
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Create or update profile (POST or PUT do same update here)
// app.post("/profile", authMiddleware, async (req, res) => {
//   try {
//     const { name, email, github, skills, projects } = req.body;

//     // Update user data
//     const updatedUser = await User.findByIdAndUpdate(
//       req.userId,
//       { name, email, github, skills, projects },
//       { new: true, runValidators: true }
//     ).select("-password -__v");

//     if (!updatedUser)
//       return res.status(404).json({ error: "User not found" });

//     res.json(updatedUser);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

app.put("/profile", authMiddleware, async (req, res) => {
  try {
    const { name, email, github, skills, projects } = req.body;

    const updatedUser = await User.findByIdAndUpdate(
      req.userId,
      { name, email, github, skills, projects },
      { new: true, runValidators: true }
    ).select("-password -__v");

    if (!updatedUser)
      return res.status(404).json({ error: "User not found" });

    res.json(updatedUser);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Optional: delete user profile
app.delete("/profile", authMiddleware, async (req, res) => {
  try {
    await User.findByIdAndDelete(req.userId);
    res.json({ message: "Profile deleted" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
});

// Start server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 Server running on http://localhost:${PORT}`)
);
