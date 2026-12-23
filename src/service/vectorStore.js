import { createHash } from "node:crypto";
import { OpenAIEmbeddings } from "@langchain/openai";
import { Pinecone } from "@pinecone-database/pinecone";


const embeddings = new OpenAIEmbeddings({ model: "text-embedding-3-small" });


const pc = new Pinecone({
  apiKey: process.env.PINECONE_API_KEY,
});

function getIndex(namespace) {
  const indexName = process.env.PINECONE_INDEX || "git-wiki";
  return pc.index({ name: indexName }).namespace(namespace);
}
