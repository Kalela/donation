import "reflect-metadata";
import "dotenv/config";
import express, { Application, Request, Response } from "express";
import authRoutes from "./routes/auth/auth";
import ledgerRoutes from "./routes/ledger/ledger";
import donationRoutes from "./routes/donation/donation";
import dataSource from "./db/datasource";

const app: Application = express();
const port = 3000; // The port your express server will be running on.

dataSource
    .initialize()
    .then(() => {
        app.listen(port, () => {
            console.log(`Server is running on http://localhost:${port}`);
        });
    })
    .catch((err) => {
        console.error("Failed to initialize data source:", err);
        process.exit(1);
    });

// Enable URL-encoded form data parsing
app.use(express.urlencoded({ extended: true }));

// Middleware to parse JSON bodies
app.use(express.json());

// Basic route
app.get('/', (req: Request, res: Response) => {
  res.send('Hello, TypeScript + Express!');
});

app.use('/api/auth', authRoutes)
app.use('/api/ledger', ledgerRoutes)
app.use('/api/donations', donationRoutes)

// Start the server
app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`);
});