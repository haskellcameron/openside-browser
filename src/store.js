import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { textField } from './shared.js';

export class Store {
  constructor(directory) {
    this.directory = directory;
    fs.mkdirSync(directory, {recursive:true, mode:0o700});
    this.file = path.join(directory, 'workspace.json');
    this.data = {version:1,tabs:[],activeTab:null,bookmarks:[],memory:[],tasks:[],routines:[],settings:{endpoint:'http://127.0.0.1:11434/v1',model:'llama3.2',theme:'light'}};
    if (fs.existsSync(this.file)) {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8'));
      if (saved.version !== 1 || !['tabs','bookmarks','memory','tasks','routines'].every(k => Array.isArray(saved[k]))) throw new Error('Unsupported workspace file. Back it up before resetting.');
      this.data = {...this.data,...saved,settings:{...this.data.settings,...saved.settings}};
      for (const task of this.data.tasks) if (['running','waiting'].includes(task.status)) {
        task.status = 'interrupted';
        task.error = 'OpenSide closed during this task. Resume it to continue.';
      }
    }
  }
  save() {
    const temporary = `${this.file}.tmp`;
    fs.writeFileSync(temporary, JSON.stringify(this.data,null,2), {mode:0o600});
    fs.renameSync(temporary, this.file);
  }
  memorySearch(query = '') {
    const terms = String(query).toLowerCase().split(/\s+/).filter(Boolean);
    return this.data.memory.filter(note => terms.every(t => `${note.title} ${note.content}`.toLowerCase().includes(t)));
  }
  memorySave(input) {
    const title = textField(input.title, 'Title', 200);
    const content = textField(input.content, 'Memory', 50000);
    let note = input.id && this.data.memory.find(n => n.id === input.id);
    if (input.id && !note) throw new Error('Memory note not found.');
    if (note) Object.assign(note,{title,content,updatedAt:new Date().toISOString()});
    else {
      note = {id:randomUUID(),title,content,updatedAt:new Date().toISOString()};
      this.data.memory.unshift(note);
    }
    this.save(); return note;
  }
}
