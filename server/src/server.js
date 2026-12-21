import express from "express";
import dotenv from "dotenv";

const app = express();

const PORT  = 5000;

export const server = app.listen( PORT , () => {;
  console.log("active port is this ",PORT);
})
