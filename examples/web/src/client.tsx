import { type FunctionComponent, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

const worker = new Worker('worker.js', {
  type: 'module',
});

console.info(worker);

// const App: FunctionComponent<{ engine: Engine }> = ({ engine }) => {
//   const [resources, setResources] = useState<Array<Selector>>([]);
//   const [result, setResult] = useState<Array<Row>>([]);

//   useEffect(() => {
//     engine.list().then(setResources);
//   }, [engine]);

//   const handleCreate = async () => {
//     await engine.create({
//       type: "database",
//       id: crypto.randomUUID(),
//     });

//     setResources(await engine.list());
//   };

//   const handleInsert = async () => {
//     const res = await engine.storage.query(resources[0]!, {
//       statements: ["CREATE TABLE IF NOT EXISTS samples (sample TEXT PRIMARY KEY);", {
//         sql: "INSERT INTO samples (sample) VALUES (?)",
//         params: [crypto.randomUUID()],
//       }],
//       transaction: false,
//       raw: false,
//     });

//     setResult(res);
//   };

//   const handleRead = async () => {
//     const res = await engine.storage.query(resources[0]!, {
//       statements: ['SELECT COUNT(sample) FROM samples;', "SELECT * FROM samples LIMIT 50;"],
//       transaction: false,
//       raw: false,
//     });

//     setResult(res);
//   };

//   return (
//     <div>

//       <h3>Databases</h3>

//       <button onClick={handleCreate}>Create Database</button>

//       <ul>
//         {resources.map((resource) => (
//           <li key={resource.id}>{resource.id} ({resource.type})</li>
//         ))}
//       </ul>

//       <h3>Query</h3>

//       <button onClick={handleInsert}>Insert</button>
//       <button onClick={handleRead}>Read</button>

//       <pre>{JSON.stringify(result, null, 2)}</pre>
//     </div>
//   );
// };

// biome-ignore lint/nursery/useComponentExportOnlyModules: Required.
const App: FunctionComponent = () => {
  return (
    <div>
      <h1>Hello World</h1>
    </div>
  );
};

const elem = document.getElementById('root')!;

const app = (
  <StrictMode>
    {/* <App engine={engine} /> */}
    <App />
  </StrictMode>
);

createRoot(elem).render(app);
