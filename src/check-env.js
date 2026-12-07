import "dotenv/config";
import Database from "better-sqlite3";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { GoogleGenAI } from "@google/genai";

console.log("Node:", process.version);
console.log("SDK de MCP:", typeof McpServer === "function" ? "OK" : "FALLA");

const db = new Database(":memory:");
console.log("SQLite versión:", db.prepare("select sqlite_version() as v").get().v);

console.log("Clave Gemini cargada:", Boolean(process.env.GEMINI_API_KEY));
console.log("Modelo configurado:", process.env.GEMINI_MODEL || "(ninguno)");

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

try {
  const r = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL,
    contents: "Responde solo con la palabra OK",
  });
  console.log("Gemini responde:", r.text.trim());
} catch (e) {
  console.log("Gemini FALLÓ:", e.message);
  console.log("--- Modelos Flash disponibles para tu clave ---");
  try {
    const lista = await ai.models.list();
    for await (const m of lista) {
      if (m.name.includes("flash")) console.log(m.name.replace("models/", ""));
    }
  } catch (e2) {
    console.log("No se pudo listar modelos:", e2.message);
  }
}