import React, { useMemo, useRef, useState } from 'react';

const sample = {
  displayFieldName: "NAME",
  geometryType: "esriGeometryPolygon",
  spatialReference: { wkid: 27700, latestWkid: 27700 },
  fields: [
    { name: "OBJECTID", type: "esriFieldTypeOID" },
    { name: "NAME", type: "esriFieldTypeString" },
    { name: "STATUS", type: "esriFieldTypeString" },
    { name: "MEASURE", type: "esriFieldTypeDouble" }
  ],
  features: [
    { attributes: { OBJECTID: 357, NAME: "TEHIDY", STATUS: "Known as a Country Park", MEASURE: 104.79 } },
    { attributes: { OBJECTID: 358, NAME: "TERRACED GARDENS RIVINGTON", STATUS: "Known as a Country Park", MEASURE: 19.89 } },
    { attributes: { OBJECTID: 359, NAME: "TESTON BRIDGE", STATUS: "Accredited", MEASURE: 12.43 } },
    { attributes: { OBJECTID: 360, NAME: "THE MERE AT ELLESMERE", STATUS: "Known as a Country Park", MEASURE: 64.32 } },
    { attributes: { OBJECTID: 361, NAME: "THE SHIRE", STATUS: "Accredited", MEASURE: 91.28 } }
  ]
};

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const typeOf = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
const pretty = v => JSON.stringify(v, null, 2);
const short = v => v === null ? 'null' : (typeof v === 'object' ? (Array.isArray(v) ? `Array(${v.length})` : `Object(${Object.keys(v).length})`) : String(v));
const part = key => /^[A-Za-z_$][\w$]*$/.test(String(key)) ? `.${key}` : `[${JSON.stringify(String(key))}]`;

function walk(value, path = '$', out = []) {
  out.push({ path, value, type: typeOf(value) });
  if (Array.isArray(value)) value.forEach((v, i) => walk(v, `${path}[${i}]`, out));
  else if (isObject(value)) Object.entries(value).forEach(([k, v]) => walk(v, path + part(k), out));
  return out;
}
function flatten(value, prefix = '', out = {}) {
  if (isObject(value)) {
    const entries = Object.entries(value);
    if (!entries.length && prefix) out[prefix] = '{}';
    entries.forEach(([k, v]) => {
      const p = prefix ? `${prefix}.${k}` : k;
      if (isObject(v)) flatten(v, p, out);
      else out[p] = Array.isArray(v) ? JSON.stringify(v) : v;
    });
  } else out[prefix || 'value'] = Array.isArray(value) ? JSON.stringify(value) : value;
  return out;
}
function discoverArrays(root) {
  const found = [];
  function visit(value, path) {
    if (Array.isArray(value)) {
      const objs = value.filter(isObject);
      if (objs.length) {
        const normalized = objs.map(obj => {
          const nested = Object.keys(obj).find(k => isObject(obj[k]) && Object.keys(obj[k]).length);
          return nested ? obj[nested] : obj;
        });
        const fields = [...new Set(normalized.flatMap(o => Object.keys(o)))];
        found.push({ path, value, rows: normalized, fields, score: fields.length + (objs.length > 1 ? 5 : 0) });
      }
      value.forEach((v, i) => visit(v, `${path}[${i}]`));
    } else if (isObject(value)) Object.entries(value).forEach(([k,v]) => visit(v, path + part(k)));
  }
  visit(root, '$');
  return found.sort((a,b) => b.score - a.score || b.rows.length - a.rows.length);
}
function saveFile(filename, text, mime = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
function Tree({ name, value, path, depth = 0 }) {
  const [open, setOpen] = useState(depth < 1);
  const expandable = Array.isArray(value) || isObject(value);
  const entries = Array.isArray(value) ? value.map((v,i) => [i,v]) : isObject(value) ? Object.entries(value) : [];
  return <div>
    <div className="tree-line" style={{paddingLeft: depth * 17}}>
      {expandable ? <button className="twisty" onClick={() => setOpen(!open)}>{open ? '▾' : '▸'}</button> : <span className="twisty-placeholder"/>}
      <span className="tree-key">{name}</span><span className="muted">:</span>
      {expandable ? <span className="type-pill">{Array.isArray(value) ? `Array · ${value.length}` : `Object · ${Object.keys(value).length}`}</span> :
        <><span className={`v-${typeOf(value)}`}>{short(value)}</span><span className="type-pill">{typeOf(value)}</span></>}
      <button className="copy-path" title="Copy JSON path" onClick={() => navigator.clipboard?.writeText(path)}>⧉</button>
    </div>
    {expandable && open && entries.map(([k,v]) => <Tree key={String(k)} name={String(k)} value={v} path={Array.isArray(value) ? `${path}[${k}]` : path + part(k)} depth={depth+1}/>)}
  </div>;
}

export default function App() {
  const [input, setInput] = useState(pretty(sample));
  const [data, setData] = useState(sample);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('table');
  const [search, setSearch] = useState('');
  const [collectionPath, setCollectionPath] = useState('');
  const [filterField, setFilterField] = useState('');
  const [operator, setOperator] = useState('contains');
  const [filterValue, setFilterValue] = useState('');
  const [sort, setSort] = useState({key:'', dir:'asc'});
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showEditor, setShowEditor] = useState(true);
  const [theme, setTheme] = useState('dark');
  const fileRef = useRef(null);

  const nodes = useMemo(() => walk(data), [data]);
  const collections = useMemo(() => discoverArrays(data), [data]);
  const chosen = collections.find(c => c.path === collectionPath) || collections[0];
  const rows = useMemo(() => chosen ? chosen.rows.map((r,i) => ({...flatten(r), __path:`${chosen.path}[${i}]`})) : [], [chosen]);
  const columns = useMemo(() => [...new Set(rows.flatMap(r => Object.keys(r).filter(k => k !== '__path')))], [rows]);
  const filtered = useMemo(() => {
    let result = rows.filter(row => {
      const q = search.trim().toLowerCase();
      const searchMatch = !q || Object.entries(row).some(([k,v]) => `${k} ${String(v ?? 'null')}`.toLowerCase().includes(q));
      if (!searchMatch) return false;
      if (!filterField || filterValue === '') return true;
      const raw = row[filterField], val = String(raw ?? 'null').toLowerCase(), target = filterValue.toLowerCase();
      if (operator === 'equals') return val === target;
      if (operator === 'not equals') return val !== target;
      if (operator === 'greater than') return Number(raw) > Number(filterValue);
      if (operator === 'less than') return Number(raw) < Number(filterValue);
      if (operator === 'is empty') return raw === '' || raw === null || raw === undefined;
      if (operator === 'is not empty') return raw !== '' && raw !== null && raw !== undefined;
      return val.includes(target);
    });
    if (sort.key) result = [...result].sort((a,b) => {
      const av=a[sort.key], bv=b[sort.key];
      const cmp = typeof av === 'number' && typeof bv === 'number' ? av-bv : String(av ?? '').localeCompare(String(bv ?? ''), undefined, {numeric:true});
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return result;
  }, [rows, search, filterField, filterValue, operator, sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleRows = filtered.slice((page-1)*pageSize, page*pageSize);
  const stats = {nodes:nodes.length, objects:nodes.filter(n=>n.type==='object').length, arrays:nodes.filter(n=>n.type==='array').length, strings:nodes.filter(n=>n.type==='string').length, numbers:nodes.filter(n=>n.type==='number').length, booleans:nodes.filter(n=>n.type==='boolean').length, nulls:nodes.filter(n=>n.type==='null').length, depth:Math.max(0,...nodes.map(n=>(n.path.match(/[.[\]]/g)||[]).length))};

  function parse() {
    try { const parsed=JSON.parse(input); setData(parsed); setError(''); setPage(1); setCollectionPath(''); }
    catch(e) { setError(e.message); }
  }
  function updateInput(v) { setInput(v); }
  function loadFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => { setInput(String(reader.result)); try { setData(JSON.parse(String(reader.result))); setError(''); setCollectionPath(''); } catch(e) { setError(e.message); } };
    reader.readAsText(file);
  }
  function setSortKey(key) { setSort(s => ({key, dir:s.key===key && s.dir==='asc'?'desc':'asc'})); setPage(1); }

  return <div className={`app ${theme}`}>
    <header className="topbar">
      <div className="brand"><div className="brand-icon">{'{ }'}</div><div><strong>JSON Explorer</strong><small>Universal data workspace</small></div></div>
      <div className="top-actions">
        <button className="ghost" onClick={() => setShowEditor(!showEditor)}>{showEditor?'Hide editor':'Show editor'}</button>
        <button className="ghost" onClick={() => setTheme(theme==='dark'?'light':'dark')}>{theme==='dark'?'☀ Light':'☾ Dark'}</button>
        <button className="ghost" onClick={() => saveFile('data.json', pretty(data))}>↓ Export JSON</button>
      </div>
    </header>
    <main>
      <section className="intro"><div><div className="eyebrow">DEVELOPER TOOLKIT</div><h1>Understand any JSON.</h1><p>Paste, inspect, search, filter and explore structured data — entirely in your browser.</p></div><div className="privacy"><span className="live-dot"/> Local processing · Your data stays in this browser</div></section>
      {showEditor && <section className="editor-panel panel">
        <div className="panel-heading"><div><span className="step">01</span><strong>JSON input</strong><span className="subtle">Paste JSON or upload a file</span></div><div className="button-row"><button className="secondary" onClick={() => fileRef.current?.click()}>↑ Upload .json</button><input ref={fileRef} hidden type="file" accept=".json,application/json,.txt" onChange={e=>loadFile(e.target.files?.[0])}/><button className="secondary" onClick={()=>{setInput('');setError('')}}>Clear</button><button className="primary" onClick={parse}>Analyze JSON ↗</button></div></div>
        <textarea spellCheck="false" className="json-input" value={input} onChange={e=>updateInput(e.target.value)} placeholder="Paste any valid JSON here..."/>
        {error && <div className="error">Invalid JSON: {error}</div>}
      </section>}
      <section className="stats-grid">
        <Stat label="TOTAL NODES" value={stats.nodes}/><Stat label="OBJECTS" value={stats.objects}/><Stat label="ARRAYS" value={stats.arrays}/><Stat label="MAX DEPTH" value={stats.depth}/>
        <Stat label="STRINGS" value={stats.strings}/><Stat label="NUMBERS" value={stats.numbers}/><Stat label="BOOLEANS" value={stats.booleans}/><Stat label="NULL VALUES" value={stats.nulls}/>
      </section>
      <section className="workspace panel">
        <div className="workspace-head"><div><span className="step">02</span><strong>Explore data</strong><span className="subtle">{nodes.length.toLocaleString()} nodes analyzed</span></div><div className="tabs">
          {['table','tree','cards','raw'].map(t=><button key={t} className={tab===t?'tab active':'tab'} onClick={()=>setTab(t)}>{t==='raw'?'Raw JSON':t[0].toUpperCase()+t.slice(1)}</button>)}
        </div></div>
        <div className="toolbar">
          <div className="searchbox"><span>⌕</span><input value={search} onChange={e=>{setSearch(e.target.value);setPage(1)}} placeholder="Search rows by any field or value..."/>{search && <button onClick={()=>setSearch('')}>×</button>}</div>
          {collections.length>0 && <select value={chosen?.path || ''} onChange={e=>{setCollectionPath(e.target.value);setPage(1)}}>{collections.map(c=><option key={c.path} value={c.path}>{c.path} · {c.rows.length} records</option>)}</select>}
        </div>
        {tab==='table' && <div className="table-area">
          {chosen ? <>
            <div className="filterbar">
              <span className="filter-label">FILTER</span>
              <select value={filterField} onChange={e=>setFilterField(e.target.value)}><option value="">Choose field</option>{columns.map(c=><option key={c}>{c}</option>)}</select>
              <select value={operator} onChange={e=>setOperator(e.target.value)}>{['contains','equals','not equals','greater than','less than','is empty','is not empty'].map(o=><option key={o}>{o}</option>)}</select>
              {!['is empty','is not empty'].includes(operator) && <input value={filterValue} onChange={e=>{setFilterValue(e.target.value);setPage(1)}} placeholder="Filter value..."/>}
              <button className="text-button" onClick={()=>{setFilterField('');setFilterValue('');setOperator('contains');setSearch('')}}>Clear all</button>
              <span className="result-count">{filtered.length} results</span>
            </div>
            <div className="table-scroll"><table><thead><tr>{columns.map(c=><th key={c}><button onClick={()=>setSortKey(c)}>{c} {sort.key===c?(sort.dir==='asc'?'↑':'↓'):'↕'}</button></th>)}</tr></thead><tbody>
              {visibleRows.map((r,i)=><tr key={r.__path}>{columns.map(c=><td key={c}>{r[c]===null?<span className="null-cell">null</span>:typeof r[c]==='object'?JSON.stringify(r[c]):String(r[c] ?? '')}</td>)}</tr>)}
              {!visibleRows.length && <tr><td colSpan={Math.max(columns.length,1)} className="empty">No matching records. Try changing your search or filters.</td></tr>}
            </tbody></table></div>
            <div className="pagination"><span>Showing {filtered.length?((page-1)*pageSize+1):0}–{Math.min(page*pageSize,filtered.length)} of {filtered.length}</span><div><select value={pageSize} onChange={e=>{setPageSize(Number(e.target.value));setPage(1)}}><option value="10">10 / page</option><option value="25">25 / page</option><option value="50">50 / page</option><option value="100">100 / page</option></select><button disabled={page<=1} onClick={()=>setPage(page-1)}>←</button><span>{page} / {totalPages}</span><button disabled={page>=totalPages} onClick={()=>setPage(page+1)}>→</button></div></div>
            <div className="export-row"><button className="text-button" onClick={()=>saveFile('filtered-data.json',pretty(filtered.map(({__path,...r})=>r)))}>↓ Export filtered JSON</button><button className="text-button" onClick={()=>saveFile('filtered-data.csv',[columns.join(','),...filtered.map(r=>columns.map(c=>`"${String(r[c]??'').replaceAll('"','""')}"`).join(','))].join('\\n'),'text/csv')}>↓ Export filtered CSV</button></div>
          </> : <Empty title="No object array detected" text="This JSON is still supported. Use Tree or Raw JSON to inspect it, or paste an array of objects to unlock the data grid."/>}
        </div>}
        {tab==='tree' && <div className="tree-area"><Tree name="$" value={data} path="$"/></div>}
        {tab==='cards' && <div className="cards-area">{chosen ? filtered.slice(0,100).map((r,i)=><article className="data-card" key={r.__path}><div className="card-index">RECORD {i+1}</div>{Object.entries(r).filter(([k])=>k!=='__path').slice(0,8).map(([k,v])=><div className="kv" key={k}><span>{k}</span><strong>{String(v ?? 'null')}</strong></div>)}</article>) : <Empty title="No record collection detected" text="Tree and Raw JSON views are available for every valid JSON value."/>}</div>}
        {tab==='raw' && <pre className="raw-view">{pretty(data)}</pre>}
      </section>
      <footer><span>JSON Explorer <b>·</b> v1.0</span><span>Built for any valid JSON structure</span></footer>
    </main>
  </div>;
}
function Stat({label,value}) { return <div className="stat panel"><span>{label}</span><strong>{value.toLocaleString()}</strong></div>; }
function Empty({title,text}) { return <div className="empty-state"><div className="empty-icon">{'{ }'}</div><strong>{title}</strong><p>{text}</p></div>; }
