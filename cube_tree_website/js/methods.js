/** The methods and their variants (written by research/tools/export-methods.js). */
'use strict';

const METHOD_LIST = [
  {"id":"CFOP","name":"CFOP","variant":"OLL + PLL","sets":["oll","pll"],"pairs":true},
  {"id":"CFOP-4LLL","name":"CFOP","variant":"2-look OLL + PLL","sets":["eoll","ocll","cpll","epll"],"pairs":true},
  {"id":"CFOP-COLL","name":"CFOP","variant":"COLL + EPLL","sets":["oll","pll","coll","epll"],"pairs":true},
  {"id":"CFOP-OLLCP","name":"CFOP","variant":"OLLCP","sets":["ollcp","epll"],"pairs":true},
  {"id":"CFOP-ZBLL","name":"CFOP","variant":"ZBLL when it comes","sets":["oll","pll","zbll"],"pairs":true},
  {"id":"CFOP-1LLL","name":"CFOP","variant":"1LLL","sets":["1lll"],"pairs":true},
  {"id":"ZB","name":"CFOP","variant":"ZB: ZBLS + ZBLL","sets":["zbls","zbll"],"pairs":true},
  {"id":"CFOP-WV","name":"CFOP","variant":"Winter variation","sets":["oll","pll","wv"],"pairs":true},
  {"id":"Roux","name":"Roux","variant":"CMLL + LSE","sets":["cmll"]},
  {"id":"Roux-EOLR","name":"Roux","variant":"EOLR","sets":["cmll","eolr"]},
  {"id":"Roux-2LCMLL","name":"Roux","variant":"2-look CMLL + LSE","sets":["cmll-co","cmll-cp"]},
  {"id":"ZBRoux","name":"Roux","variant":"ZBRoux","sets":["zbll"]},
  {"id":"ZZ-OCLL","name":"ZZ","variant":"OCLL + PLL","sets":["ocll","pll"]},
  {"id":"ZZ-COLL","name":"ZZ","variant":"COLL + EPLL","sets":["coll","epll"]},
  {"id":"ZZ-ZBLL","name":"ZZ","variant":"ZBLL","sets":["zbll"]},
  {"id":"ZZ-EOLine-ZBLL","name":"ZZ","variant":"EOLine + ZBLL","sets":["zbll"]},
  {"id":"Petrus","name":"Petrus","sets":["ocll","pll","coll","epll","zbll"]},
  {"id":"CFCE","name":"CFOP","variant":"CFCE: CLL + ELL","sets":["cll","ell"],"pairs":true},
  {"id":"LEOR","name":"LEOR","sets":["ocll","pll","coll","epll","zbll"]},
  {"id":"Nautilus-L5E","name":"Nautilus","variant":"NCLL + L5E","sets":["ncll","l5e"]},
  {"id":"Nautilus-LSLL","name":"Nautilus","variant":"Last slot + last layer","sets":["ocll","pll","coll","epll","zbll"]},
  {"id":"APB","name":"APB","sets":["ocll","pll","coll","epll","zbll"]},
  {"id":"YruRU","name":"YruRU","sets":["2gll"]},
  {"id":"2GR","name":"2GR","sets":["2gll"]},
  {"id":"Mehta-6CP","name":"Mehta","variant":"6CP + L5EP","sets":["eole","6co","6cp","l5ep"]},
  {"id":"Mehta-APDR","name":"Mehta","variant":"APDR + PLL","sets":["eole","6co","apdr","pll-m"]},
  {"id":"Mehta-CDRLL","name":"Mehta","variant":"CDRLL + L5EP","sets":["eole","dcal","cdrll","l5ep"]},
  {"id":"Mehta-JTLE","name":"Mehta","variant":"JTLE + PLL","sets":["eole","dcal","jtle","pll-m"]},
  {"id":"Mehta-TDR","name":"Mehta","variant":"TDR + ZBLL","sets":["eole","zbll-m"]},
  {"id":"Mehta-OS","name":"Mehta","variant":"Whichever is fastest","sets":["eole","6co","6cp","l5ep","apdr","pll-m","dcal","cdrll","jtle","zbll-m"]},
  {"id":"LBL","name":"Layer by layer","sets":["eoll","ocll","cpll","epll"],"unranked":true},
];
const methodById = id => METHOD_LIST.find(m => m.id === id) || null;
if (typeof module !== 'undefined' && module.exports) module.exports = { METHOD_LIST, methodById };
