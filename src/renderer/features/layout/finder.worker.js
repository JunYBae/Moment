import { buildIndex, searchIndex } from './finderSearch.mjs';

let rows = [];
self.onmessage = ({data}) => {
  if (data.source) {
    rows = buildIndex(data.source);
    return;
  }
  self.postMessage({id:data.id, matches:searchIndex(rows, data.query)});
};
