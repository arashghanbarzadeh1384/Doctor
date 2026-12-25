import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname);

export default {
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globals: true,
    root: projectRoot,
    alias: {
      "@": path.resolve(__dirname, ".")
    }
  }
};
