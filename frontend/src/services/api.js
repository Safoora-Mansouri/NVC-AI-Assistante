import axios from "axios";

export const analyzeText = (text) => {
  return axios.post("https://nvc-ai-assistante.onrender.com/analyze", { text });
};