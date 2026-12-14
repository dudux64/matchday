/** Valida public/data/feed.json com o mesmo schema que o site usa. Sai com erro se o feed não passar. */
import { readFileSync } from "node:fs";
import { FeedSchema } from "../src/lib/data/feed/feed-types";

const path = process.argv[2] ?? "public/data/feed.json";
const result = FeedSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
if (!result.success) {
  console.error(`feed inválido: ${result.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`);
  process.exit(1);
}
console.log(`feed válido: ${result.data.matches.length} jogos`);
