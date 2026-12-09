import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

export function dataDirectory() {
  if (process.env.OPENSIDE_DATA_DIR) return path.resolve(process.env.OPENSIDE_DATA_DIR);
  const root = process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support')
    : process.platform === 'win32' ? process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming')
    : process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config');
  return path.join(root, 'openside');
}

export function socketPath(directory) {
  const id = createHash('sha256').update(directory).digest('hex').slice(0, 20);
  return process.platform === 'win32' ? `\\\\.\\pipe\\openside-${id}`
    : path.join(os.tmpdir(), `openside-${process.getuid?.() || 'user'}-${id}.sock`);
}

export function webUrl(value) {
  if (typeof value !== 'string' || !value.trim()) throw new Error('Enter a URL or search term.');
  const input = value.trim();
  let candidate = input;
  if (/^(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(input)) candidate=`http://${input}`;
  else if (!/^[a-z][a-z\d+.-]*:/i.test(input)) {
    candidate = /^[\w.-]+\.[a-z]{2,}([/:?#]|$)/i.test(input) ? `https://${input}`
      : `https://duckduckgo.com/?q=${encodeURIComponent(input)}`;
  }
  const url = new URL(candidate);
  if (!['https:', 'http:'].includes(url.protocol)) throw new Error('Only HTTP and HTTPS pages are supported.');
  if (url.username || url.password) throw new Error('URLs containing credentials are not supported.');
  return url.href;
}

export function textField(value, name, max = 20000) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) throw new Error(`${name} must contain 1–${max} characters.`);
  return value.trim();
}

export const toolDefinitions = [
  ['browser_tabs', 'List browser tabs. Use an exact tab_id from this list.', {}],
  ['browser_open', 'Open an HTTP(S) URL in a new tab.', {url:{type:'string'}}],
  ['browser_snapshot', 'Read visible page text and interactive element refs. Password fields and editable values are excluded. Refs expire after navigation or a new snapshot.', {tab_id:{type:'string'}}],
  ['browser_click', 'Click a ref from the latest snapshot. Requires human approval in OpenSide.', {tab_id:{type:'string'},ref:{type:'string'}}],
  ['browser_fill', 'Fill a non-password editable ref. Requires human approval. Never use for secrets.', {tab_id:{type:'string'},ref:{type:'string'},text:{type:'string'}}],
  ['browser_scroll', 'Scroll a tab by a vertical pixel delta.', {tab_id:{type:'string'},delta:{type:'number'}}],
  ['browser_screenshot', 'Capture the visible viewport as a PNG. This may include private page content.', {tab_id:{type:'string'}}],
  ['memory_search', 'Search user-saved local memory by text. Empty query lists all notes.', {query:{type:'string'}}],
  ['memory_read', 'Read a saved memory note by id.', {id:{type:'string'}}],
].map(([name,description,properties]) => ({name,description,inputSchema:{type:'object',properties,required:Object.keys(properties),additionalProperties:false}}));

export function validateTool(name, args) {
  const tool = toolDefinitions.find(t => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new Error('Tool arguments must be an object.');
  for (const key of Object.keys(args)) if (!(key in tool.inputSchema.properties)) throw new Error(`Unknown argument: ${key}`);
  for (const [key,schema] of Object.entries(tool.inputSchema.properties)) {
    if (typeof args[key] !== schema.type || (schema.type === 'number' && !Number.isFinite(args[key]))) throw new Error(`Invalid ${key}.`);
    if (schema.type === 'string' && args[key].length > 20000) throw new Error(`${key} is too long.`);
  }
  return args;
}
