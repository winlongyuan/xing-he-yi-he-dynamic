'use strict';

// API 公共工具：CORS、JSON 响应、请求体解析、错误处理
function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
}

function send(res, status, obj) {
  res.status(status);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.json(obj);
}

// Vercel 会自动解析 JSON 请求体；这里同时兼容字符串体与未解析体
function readJson(req) {
  var b = req.body;
  if (b === undefined || b === null || b === '') return {};
  if (typeof b === 'string') {
    try { return JSON.parse(b); } catch (e) { return {}; }
  }
  return b;
}

function handleError(res, err) {
  console.error(err);
  send(res, err.status || 500, { ok: false, error: err.message || 'Internal error' });
}

// 返回 false 表示请求已处理完毕（OPTIONS 预检或方法不允许），调用方直接 return
function methodGuard(req, res, allowed) {
  if (req.method === 'OPTIONS') {
    res.status(204);
    res.end();
    return false;
  }
  if (allowed.indexOf(req.method) === -1) {
    send(res, 405, { ok: false, error: 'Method ' + req.method + ' not allowed' });
    return false;
  }
  return true;
}

// 章节归一化：只接受 ch3 / ch4 / ch5 / ch6 / ch7（第七、八章合并）/ ch9（第九、十章+综述合并）/ ch0（绪论+第一、二章合并），其余一律缺省为 ch3（第三章）。
// 各章节的 API 与前端都传 chapter 参数；新章节上线时只须在这里加一个值。
function normalizeChapter(v) {
  return (v === 'ch0' || v === 'ch4' || v === 'ch5' || v === 'ch6' || v === 'ch7' || v === 'ch9') ? v : 'ch3';
}

module.exports = { cors, send, readJson, handleError, methodGuard, normalizeChapter };
