import {execFileSync} from 'node:child_process';

// pull_request checks out the merge preview: its first parent is the current base.
// --no-renames prevents a move from code to docs from hiding a code removal.
const changed=execFileSync('git',['diff','--name-only','--no-renames','-z','HEAD^1','HEAD'],{encoding:'utf8'}).split('\0').filter(Boolean);
const docsOnly=changed.length>0&&changed.every(path=>
  /\.mdx?$/i.test(path)||/^docs\/.*\.(?:csv|txt|pdf|xlsx|svg|png|jpe?g|webp)$/i.test(path)
);
console.log(`docs_only=${docsOnly}`);
