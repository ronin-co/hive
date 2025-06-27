import { StrictMode, useEffect, useState, type FunctionComponent } from "react";
import { createRoot } from "react-dom/client";
import "@/index.css";
import { ConsoleLogger } from "@sqlite-engine/console-logger";
import { RemoteStorage } from "@sqlite-engine/remote-storage";
import { WasmDriver } from "@sqlite-engine/wasm-driver";
import { Engine } from "sqlite-engine";
import type { Row, Selector } from "@sqlite-engine/sdk";
import { MemoryStorage } from "@sqlite-engine/memory-storage";

const logger = new ConsoleLogger();

const engine = new Engine({
  logger,
  storage: new RemoteStorage({  
    logger,
    remote: {
      host: "http://localhost:3001",
    },
    cache: new MemoryStorage({
      driver: new WasmDriver({
        locateBinary: () => 'http://localhost:3000/sqlite3.wasm',
      }),
    }),
  }),
});

const App: FunctionComponent<{ engine: Engine }> = ({ engine }) => {
  const [resources, setResources] = useState<Array<Selector>>([]);
  const [result, setResult] = useState<Array<Row>>([]);

  useEffect(() => {
    engine.list().then(setResources);
  }, [engine]);

  const handleCreate = async () => {
    await engine.create({
      type: "database",
      id: crypto.randomUUID(),
    });

    setResources(await engine.list());
  };

  const handleInsert = async () => {
    const res = await engine.storage.query(resources[0]!, {
      statements: ["CREATE TABLE IF NOT EXISTS samples (sample TEXT);", {
        sql: "INSERT INTO samples (sample) VALUES (?)",
        params: [crypto.randomUUID()],
      }],
      transaction: false,
      raw: false,
    });

    setResult(res);
  };

  const handleRead = async () => {
    const res = await engine.storage.query(resources[0]!, {
      statements: ["SELECT * FROM samples;"],
      transaction: false,
      raw: false,
    });

    setResult(res);
  };

  return (
    <div>

      <h3>Databases</h3>

      <button onClick={handleCreate}>Create Database</button>

      <ul>
        {resources.map((resource) => (
          <li key={resource.id}>{resource.id} ({resource.type})</li>
        ))}
      </ul>

      <h3>Query</h3>

      <button onClick={handleInsert}>Insert</button>
      <button onClick={handleRead}>Read</button>

      <pre>{JSON.stringify(result, null, 2)}</pre>
    </div>
  );
};

const elem = document.getElementById("root")!;

const app = (
  <StrictMode>
    <App engine={engine} />
  </StrictMode>
);

if (import.meta.hot) {
  // With hot module reloading, `import.meta.hot.data` is persisted.
  const root = (import.meta.hot.data.root ??= createRoot(elem));
  root.render(app);
} else {
  // The hot module reloading API is not available in production.
  createRoot(elem).render(app);
}
