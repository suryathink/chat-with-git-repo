import "dotenv/config"; // must be first: loads .env before the Inngest client is created
import express from "express";

import indexRoutes from "./routes/index.routes.js";
import chatRoutes from "./routes/chat.routes.js";

import { inngest, functions } from "./inngest/index.js";
import { serve } from "inngest/express";
/*
command to run inngest dev server
npx inngest-cli@latest dev -u http://localhost:3000/api/ingest
*/

// https://instagram.com/ig.prsweet
const app = express();
app.use(express.json());

app.use("/api/inngest", serve({ client: inngest, functions }));

const PORT = process.env.PORT;  

app.get("/", (req, res) => {
  res.send("Hello, World!");
});

app.use("/api/index", indexRoutes);
app.use("/api/chat", chatRoutes);



app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});