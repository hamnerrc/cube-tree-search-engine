// llsearch -- the best algorithms of a last-layer / last-slot case, found by
// a search that ranks while it searches (docs/score_search_plan.md).
//
// One search over every token (face, wide and slice turns, x/y/z
// rotations), cut by the score itself: a lower bound on the llScore of
// every alg that starts with the current prefix (exact parts so far + floors)
// plus a lower bound on what the rest must cost (cost pattern databases).
// Output: the case's best N algs by llScore (AlgSets.llScore, exact), best
// first.
//
// The cube model, frames and goals are llgen.cpp's (tools/llgen): pieces by
// the solved colour scheme in fixed positions, centres tracked as a frame;
// tokens and frames come from stdin (tools/ll-search.js reads them off
// facelet-cube.js).
//
// stdin:  TOKEN <i> <name> <axis> <pureU> <cubie>
//         FRAME <f> <yfamily> <cubie>
//         NF <f> <t> <frame>
//         TABLES <dir>
//         PARAMS <set> <goal> <mcc x10> <left> <lead> <move> <natural> <pen x NTOK>
//         FLOORBITS <NTOK+1 values: per-token least bits the tables assume, then </s>>
//         LM <file>            (float64 trigram bits, (V+1)^2*V, V = 55)
//         SCORE <tokens...>    -> "SCORE <score>"
//         FUZZ <n> <seed>      -> checks every prefix floor <= the exact score
//         CASE <id> <topN> <seedBound> <maxDepth> <nStarts> <cubie...>
// stdout: CASE <id> <found> <best> <bound> <nodes> <ms> <h0>, then
//         S <score> <start> <tokens...>, BAND lines, END <id>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cstdint>
#include <chrono>
#include <string>
#include <vector>
#include <array>
#include <map>
#include <set>
#include <unordered_set>
#include <iostream>
#include <fstream>
#include <sstream>
#include <algorithm>
#include <random>
#include <sys/stat.h>
#include <unistd.h>
#include <atomic>
#include <mutex>
#include <thread>
#include "mcc.h"

using namespace std;

struct Cubie { int cp[8], co[8], ep[12], eo[12]; };
static Cubie mul(const Cubie &a, const Cubie &b) { // a, then b
  Cubie c;
  for (int i = 0; i < 8; i++) { c.cp[i] = a.cp[b.cp[i]]; c.co[i] = (a.co[b.cp[i]] + b.co[i]) % 3; }
  for (int i = 0; i < 12; i++) { c.ep[i] = a.ep[b.ep[i]]; c.eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2; }
  return c;
}
static Cubie identity() {
  Cubie c;
  for (int i = 0; i < 8; i++) { c.cp[i] = i; c.co[i] = 0; }
  for (int i = 0; i < 12; i++) { c.ep[i] = i; c.eo[i] = 0; }
  return c;
}
static Cubie readCubie(istream &in) {
  Cubie c;
  for (int i = 0; i < 8; i++) in >> c.cp[i];
  for (int i = 0; i < 8; i++) in >> c.co[i];
  for (int i = 0; i < 12; i++) in >> c.ep[i];
  for (int i = 0; i < 12; i++) in >> c.eo[i];
  return c;
}

// ---- coordinates (llgen.cpp) -------------------------------------------------
static const int NCP = 40320, NTW = 2187, NPL = 665280;
static const size_t NC = (size_t)NCP * NTW, NE6 = (size_t)NPL * 64;
static int cpRank(const int *p) {
  int r = 0;
  for (int i = 0; i < 8; i++) { int s = 0; for (int j = i + 1; j < 8; j++) if (p[j] < p[i]) s++; r = r * (8 - i) + s; }
  return r;
}
static void cpUnrank(int r, int *p) {
  int code[8];
  for (int i = 7; i >= 0; i--) { code[i] = r % (8 - i); r /= (8 - i); }
  bool used[8] = {};
  for (int i = 0; i < 8; i++) { int s = code[i]; for (int v = 0; v < 8; v++) if (!used[v]) { if (s == 0) { p[i] = v; used[v] = true; break; } s--; } }
}
static int twRank(const int *o) { int r = 0; for (int i = 0; i < 7; i++) r = r * 3 + o[i]; return r; }
static void twUnrank(int r, int *o) { int s = 0; for (int i = 6; i >= 0; i--) { o[i] = r % 3; r /= 3; s += o[i]; } o[7] = (3 - s % 3) % 3; }
static int plRank(const int *pos) {
  int r = 0; bool used[12] = {};
  for (int i = 0; i < 6; i++) { int s = 0; for (int v = 0; v < pos[i]; v++) if (!used[v]) s++; used[pos[i]] = true; r = r * (12 - i) + s; }
  return r;
}
static void plUnrank(int r, int *pos) {
  int code[6];
  for (int i = 5; i >= 0; i--) { code[i] = r % (12 - i); r /= (12 - i); }
  bool used[12] = {};
  for (int i = 0; i < 6; i++) { int s = code[i]; for (int v = 0; v < 12; v++) if (!used[v]) { if (s == 0) { pos[i] = v; used[v] = true; break; } s--; } }
}
static const int TRACK[2][6] = { { 0, 1, 2, 3, 8, 9 }, { 4, 5, 6, 7, 10, 11 } };

// ---- tokens --------------------------------------------------------------------
static const int MAXT = 64, MAXF = 24;
static int NTOK = 0;
static string TOKNAME[MAXT];
static int TOKAXIS[MAXT], TOKPUREU[MAXT], TOKINV[MAXT];
static char TOKFACE[MAXT];
static bool TOKROT[MAXT], TOKCORNERS[MAXT], TOKEDGES[MAXT];
static bool TOK_ISU[MAXT], TOK_ISD[MAXT]; // [0] == 'U'; [0] lower-cased == 'd' (algSpeed's ignoreauf)
static Cubie TOKC[MAXT];
static Cubie ROT[MAXF];
static bool YFAM[MAXF];
static int NF[MAXF][MAXT];
static mcc::MccTok MT[MAXT];

// c4/e4: where the four U-layer corners / edges are (ordered, 1680 / 11880):
// jointly, the one coordinate that sees corners and edges turned apart (H perm
// is "solved" to every other table: corners solved, edges a U2)
static const int N4C = 1680, N4E = 11880;
static vector<uint16_t> c4Move, e4Move;
static int rankK(const int *pos, int k, int n) {
  int r = 0; bool used[12] = {};
  for (int i = 0; i < k; i++) { int s = 0; for (int v = 0; v < pos[i]; v++) if (!used[v]) s++; used[pos[i]] = true; r = r * (n - i) + s; }
  return r;
}
static void unrankK(int r, int *pos, int k, int n) {
  int code[12];
  for (int i = k - 1; i >= 0; i--) { code[i] = r % (n - i); r /= (n - i); }
  bool used[12] = {};
  for (int i = 0; i < k; i++) { int s = code[i]; for (int v = 0; v < n; v++) if (!used[v]) { if (s == 0) { pos[i] = v; used[v] = true; break; } s--; } }
}
static vector<uint16_t> cpMove, twMove;
static vector<int32_t> plMove;
static vector<uint8_t> plFlip;

static void buildMoveTables() {
  cpMove.assign((size_t)NCP * MAXT, 0); twMove.assign((size_t)NTW * MAXT, 0);
  for (int r = 0; r < NCP; r++) {
    Cubie a = identity(); cpUnrank(r, a.cp);
    for (int t = 0; t < NTOK; t++) { Cubie b = mul(a, TOKC[t]); cpMove[(size_t)r * MAXT + t] = cpRank(b.cp); }
  }
  for (int r = 0; r < NTW; r++) {
    Cubie a = identity(); twUnrank(r, a.co);
    for (int t = 0; t < NTOK; t++) { Cubie b = mul(a, TOKC[t]); twMove[(size_t)r * MAXT + t] = twRank(b.co); }
  }
  static int dest[MAXT][12], flip[MAXT][12];
  for (int t = 0; t < NTOK; t++) for (int q = 0; q < 12; q++) { dest[t][TOKC[t].ep[q]] = q; flip[t][TOKC[t].ep[q]] = TOKC[t].eo[q]; }
  plMove.assign((size_t)NPL * MAXT, 0); plFlip.assign((size_t)NPL * MAXT, 0);
  for (int r = 0; r < NPL; r++) {
    int pos[6]; plUnrank(r, pos);
    for (int t = 0; t < NTOK; t++) {
      int np[6], mask = 0;
      for (int i = 0; i < 6; i++) { np[i] = dest[t][pos[i]]; if (flip[t][pos[i]]) mask |= 1 << i; }
      plMove[(size_t)r * MAXT + t] = plRank(np); plFlip[(size_t)r * MAXT + t] = mask;
    }
  }
  {
    static int cdest[MAXT][8];
    for (int t = 0; t < NTOK; t++) for (int q = 0; q < 8; q++) cdest[t][TOKC[t].cp[q]] = q;
    c4Move.assign((size_t)N4C * MAXT, 0); e4Move.assign((size_t)N4E * MAXT, 0);
    for (int r = 0; r < N4C; r++) { int pos[4], np[4]; unrankK(r, pos, 4, 8); for (int t = 0; t < NTOK; t++) { for (int i = 0; i < 4; i++) np[i] = cdest[t][pos[i]]; c4Move[(size_t)r * MAXT + t] = rankK(np, 4, 8); } }
    for (int r = 0; r < N4E; r++) { int pos[4], np[4]; unrankK(r, pos, 4, 12); for (int t = 0; t < NTOK; t++) { for (int i = 0; i < 4; i++) np[i] = dest[t][pos[i]]; e4Move[(size_t)r * MAXT + t] = rankK(np, 4, 12); } }
  }
  for (int t = 0; t < NTOK; t++) {
    Cubie &c = TOKC[t];
    TOKCORNERS[t] = TOKEDGES[t] = false;
    for (int i = 0; i < 8; i++) if (c.cp[i] != i || c.co[i]) TOKCORNERS[t] = true;
    for (int i = 0; i < 12; i++) if (c.ep[i] != i || c.eo[i]) TOKEDGES[t] = true;
  }
}

struct S { int cp, tw, pa, oa, pb, ob, c4, e4; };
static inline S applyTok(const S &s, int t) {
  S u;
  u.c4 = c4Move[(size_t)s.c4 * MAXT + t]; u.e4 = e4Move[(size_t)s.e4 * MAXT + t];
  u.cp = cpMove[(size_t)s.cp * MAXT + t]; u.tw = twMove[(size_t)s.tw * MAXT + t];
  u.pa = plMove[(size_t)s.pa * MAXT + t]; u.oa = s.oa ^ plFlip[(size_t)s.pa * MAXT + t];
  u.pb = plMove[(size_t)s.pb * MAXT + t]; u.ob = s.ob ^ plFlip[(size_t)s.pb * MAXT + t];
  return u;
}
static S fromCubie(const Cubie &c) {
  S s; s.cp = cpRank(c.cp); s.tw = twRank(c.co);
  { int pc[4], pe[4];
    for (int i = 0; i < 4; i++) { for (int p = 0; p < 8; p++) if (c.cp[p] == i) pc[i] = p; for (int p = 0; p < 12; p++) if (c.ep[p] == i) pe[i] = p; }
    s.c4 = rankK(pc, 4, 8); s.e4 = rankK(pe, 4, 12); }
  for (int t = 0; t < 2; t++) {
    int pos[6], ori = 0;
    for (int i = 0; i < 6; i++) for (int p = 0; p < 12; p++) if (c.ep[p] == TRACK[t][i]) { pos[i] = p; if (c.eo[p]) ori |= 1 << i; }
    if (t == 0) { s.pa = plRank(pos); s.oa = ori; } else { s.pb = plRank(pos); s.ob = ori; }
  }
  return s;
}
static inline size_t cIdx(int cp, int tw) { return (size_t)cp * NTW + tw; }
static inline size_t eIdx(int pl, int o) { return (size_t)pl * 64 + o; }
static inline uint64_t fullKey(const S &s, int frame) {
  uint64_t a = (uint64_t)s.cp * NTW + s.tw;
  uint64_t b = ((uint64_t)s.pa * 64 + s.oa) * NPL + s.pb;
  return (a * 0x9E3779B97F4A7C15ULL) ^ (b * 0xC2B2AE3D27D4EB4FULL) ^ ((uint64_t)s.ob << 5) ^ (uint64_t)frame;
}

// ---- the score (AlgSets.llScore) ----------------------------------------------------
static string SETNAME;
static int GOAL = 0;
static mcc::MccConstants A;
static double LEFT = 0, LEADC = 0, MOVE = 0, NAT = 0;
static double PEN[MAXT];
static double ADD[MAXT];       // the token's exact additive part: pen + left + move
static int V = 0, LM_END = -1;  // vocabulary (ids 0..V-1, START = V)
static int LMID[MAXT];
static vector<double> LM;       // [(a*(V+1)+b)*V+w]
static inline double tri(int a, int b, int w) { return LM[((size_t)a * (V + 1) + b) * V + w]; }
static double FLOORBITS[MAXT + 1]; // what the tables assume (<= the case model's least bits)

static void nextStarts(const mcc::MccTest &best, const mcc::MccTok *seq, int offset, vector<mcc::MccStart> &starts) {
  starts.clear();
  char prevType = best.j >= 1 ? seq[offset + best.j - 1].c0 : ' ';
  char prev2Type = best.j >= 2 ? seq[offset + best.j - 2].c0 : ' ';
  bool doubleRegrip = (best.l > 1 || best.l < -1) && (best.r > 1 || best.r < -1);
  bool prevIsRotation = prevType == 'X' || prevType == 'x' || prevType == 'Y' || prevType == 'y' || prevType == 'Z' || prevType == 'z';
  for (int lw = -1; lw < 2; lw++) {
    for (int rw = -1; rw < 2; rw++) {
      bool leftMatch = best.l == lw;
      bool rightMatch = best.r == rw;
      if (prevIsRotation) starts.push_back({(double)lw, (double)rw, best.speed});
      else {
        double penalty;
        int rMoveLatency = (prevType == 'R' || prev2Type == 'R' || prevType == 'r' || prev2Type == 'r') ? 1 : 0;
        int lMoveLatency = (prevType == 'L' || prev2Type == 'L' || prevType == 'l' || prev2Type == 'l') ? 1 : 0;
        if (leftMatch || doubleRegrip) {
          double rHandLatency = std::max(0.0, 2 - (best.speed - best.rmax));
          penalty = std::max(std::max(rHandLatency, (double)rMoveLatency), (double)lMoveLatency * 2);
          starts.push_back({(double)lw, (double)rw, best.speed + penalty + A.addRegrip});
        } else if (rightMatch || doubleRegrip) {
          double lHandLatency = std::max(0.0, 2 - (best.speed - best.lmax));
          penalty = std::max(std::max(lHandLatency, (double)lMoveLatency), (double)rMoveLatency * 2);
          starts.push_back({(double)lw, (double)rw, best.speed + penalty + A.addRegrip});
        }
      }
    }
  }
}
static mcc::MccTest pickBest(const vector<mcc::MccTest> &tests) {
  mcc::MccTest best = tests[0];
  for (size_t i = 1; i < tests.size(); i++) {
    const mcc::MccTest &c = tests[i];
    if (c.j == -1 && (best.j != -1 || best.speed > c.speed)) best = c;
    else if (c.j > best.j && best.j != -1) best = c;
    else if (c.j == best.j && c.speed < best.speed && best.j != -1) best = c;
  }
  return best;
}
static vector<mcc::MccStart> defaultStarts() {
  return {{0, 0, 0}, {0, -1, 1 + A.addRegrip}, {0, 1, 1 + A.addRegrip}, {-1, 0, 1 + A.addRegrip}, {1, 0, 1 + A.addRegrip}};
}

// algSpeed (whole sequence, after ignoreauf)
static double algSpeedFull(const mcc::MccTok *seq, int n) {
  int offset = 0;
  vector<mcc::MccStart> starts = defaultStarts();
  vector<mcc::MccTest> tests;
  for (int guard = 0; guard < 1000; guard++) {
    tests.clear();
    for (auto &s : starts) tests.push_back(mcc::mccTest(seq + offset, n - offset, n - offset, s.l, s.r, s.speed, A));
    for (auto &t : tests) if (t.j == -2) return NAN;
    mcc::MccTest best = pickBest(tests);
    if (best.j == -1) return mcc::jsRound(best.speed * 10) / 10;
    nextStarts(best, seq, offset, starts);
    offset += best.j;
  }
  return NAN;
}

// The least final MCC time of any sequence that starts with seq[0..n):
// the speeds only grow with each token, a round ends at the test that runs
// furthest (ties: the faster), the next round starts no faster.
static double mccFloor(const mcc::MccTok *seq, int n) {
  if (n <= 0) return 0;
  int offset = 0;
  vector<mcc::MccStart> starts = defaultStarts();
  vector<mcc::MccTest> tests;
  for (int guard = 0; guard < 1000; guard++) {
    tests.clear();
    bool live = false;
    for (auto &s : starts) {
      tests.push_back(mcc::mccTest(seq + offset, n - offset, n - offset, s.l, s.r, s.speed, A));
      if (tests.back().j == -2) return INFINITY; // never executable
      if (tests.back().j == -1) live = true;
    }
    if (live) {
      double m = INFINITY;
      for (auto &t : tests) if (t.j == -1 || t.j == n - offset) m = min(m, t.speed);
      return m - 0.05;
    }
    mcc::MccTest best = pickBest(tests);
    nextStarts(best, seq, offset, starts);
    offset += best.j;
    if (offset >= n) {
      double m = INFINITY;
      for (auto &s : starts) m = min(m, s.speed);
      return m - 0.05;
    }
  }
  return 0;
}

// algSpeed's ignoreauf on a token list: drop a leading U, or the U of a leading
// "D U" / "d U"; the same at the end.
static void ignoreAuf(vector<int> &s) {
  if (s.size() >= 1) {
    if (TOK_ISU[s[0]]) s.erase(s.begin());
    else if (s.size() >= 2 && TOK_ISD[s[0]] && TOK_ISU[s[1]]) s.erase(s.begin() + 1);
  }
  if (s.size() >= 1) {
    if (TOK_ISU[s.back()]) s.pop_back();
    else if (s.size() >= 2 && TOK_ISD[s.back()] && TOK_ISU[s[s.size() - 2]]) s.erase(s.end() - 2);
  }
}

// AlgSets.llScore(body, model, setId), bit for bit (same order of additions)
static double exactScore(const vector<int> &path) {
  vector<int> toks = path;
  int lead = 0;
  if (toks.size() > 2 && TOKROT[toks[0]] && !TOKROT[toks[1]] && toks.back() == TOKINV[toks[0]]) {
    toks.erase(toks.begin()); toks.pop_back(); lead = 1;
  }
  if (GOAL == 0) while (toks.size() > 1 && TOKROT[toks.back()]) toks.pop_back();
  int left = 0, turns = 0;
  for (int t : toks) { if (TOKFACE[t] == 'L' || TOKFACE[t] == 'l') left++; if (!TOKROT[t]) turns++; }
  vector<int> m = toks; ignoreAuf(m);
  vector<mcc::MccTok> seq; for (int t : m) seq.push_back(MT[t]);
  double sp = algSpeedFull(seq.data(), (int)seq.size());
  double pen = 0;
  for (int t : toks) if (PEN[t] != 0) pen += PEN[t];
  double s = sp + pen + LEFT * left + LEADC * lead + MOVE * turns;
  if (!toks.empty()) {
    int a = V, b = V; double total = 0;
    for (size_t i = 0; i <= toks.size(); i++) {
      int w = i < toks.size() ? LMID[toks[i]] : LM_END;
      total += tri(a, b, w);
      a = b; b = w;
    }
    s += NAT * total;
  }
  return s;
}

// ---- cost pattern databases -------------------------------------------------------
// dist[i] (bytes, units of Q, 255 = at least 255 Q): the least cost from the
// coordinate to a goal, each token priced at its floor (its exact additive
// part + least MCC increment + NAT x FLOORBITS).
static const double Q = 0.25;
static double TOKFLOOR[MAXT];
static double MCCMIN[MAXT];
struct Tables { vector<uint8_t> corner, edgeA, edgeB; unordered_set<uint64_t> exact; };
static Tables *cur = nullptr;
static string tableDir = ".";

static vector<Cubie> goalStates(int goal) {
  vector<Cubie> out;
  int TU = -1; for (int t = 0; t < NTOK; t++) if (TOKNAME[t] == "U") TU = t;
  Cubie U = TOKC[TU];
  if (goal == 0) { Cubie c = identity(); for (int k = 0; k < 4; k++) { out.push_back(c); c = mul(c, U); } return out; }
  int perm[4] = { 0, 1, 2, 3 };
  vector<array<int, 4>> perms;
  do { perms.push_back({ perm[0], perm[1], perm[2], perm[3] }); } while (next_permutation(perm, perm + 4));
  if (goal == 1) {
    for (auto &pc : perms) for (auto &pe : perms) {
      Cubie c = identity();
      for (int i = 0; i < 4; i++) { c.cp[i] = pc[i]; c.ep[i] = pe[i]; }
      out.push_back(c);
    }
  } else if (goal == 2) {
    Cubie u = identity();
    for (int k = 0; k < 4; k++) {
      for (auto &pe : perms) { Cubie c = u; for (int i = 0; i < 4; i++) c.ep[i] = pe[i]; out.push_back(c); }
      u = mul(u, U);
    }
  } else {
    for (auto &pc : perms) for (int tw = 0; tw < 27; tw++) for (auto &pe : perms) {
      Cubie c = identity();
      int t = tw, s = 0;
      for (int i = 0; i < 3; i++) { c.co[i] = t % 3; s += t % 3; t /= 3; }
      c.co[3] = (3 - s % 3) % 3;
      for (int i = 0; i < 4; i++) { c.cp[i] = pc[i]; c.ep[i] = pe[i]; }
      out.push_back(c);
    }
  }
  return out;
}
static Cubie invCubie(const Cubie &c) {
  Cubie r;
  for (int i = 0; i < 8; i++) { r.cp[c.cp[i]] = i; }
  for (int i = 0; i < 8; i++) r.co[i] = (3 - c.co[r.cp[i]]) % 3;
  for (int i = 0; i < 12; i++) { r.ep[c.ep[i]] = i; }
  for (int i = 0; i < 12; i++) r.eo[i] = c.eo[r.ep[i]];
  return r;
}

// Dial's algorithm backwards from the sources (index -> initial cost)
template <class Step>
static void dijkstra(vector<uint8_t> &d, size_t N, const vector<pair<size_t, double>> &src, Step step, const char *what) {
  d.assign(N, 255);
  for (auto &s : src) { int q = (int)floor(s.second / Q); if (q < 255 && q < d[s.first]) d[s.first] = q; }
  size_t filled = 0;
  for (int lev = 0; lev < 255; lev++) {
    size_t here = 0;
    for (size_t i = 0; i < N; i++) {
      if (d[i] != lev) continue;
      here++;
      step(i, [&](size_t j, int w) { int nd = lev + w; if (nd < 255 && nd < d[j]) d[j] = (uint8_t)nd; });
    }
    filled += here;
  }
  fprintf(stderr, "  %s: %zu of %zu below the cap\n", what, filled, N);
}

static string tableKey() {
  // the tables depend on the set's constants and the floors: a hash of both
  uint64_t h = 1469598103934665603ULL;
  auto mix = [&](double v) { uint64_t x; memcpy(&x, &v, 8); h = (h ^ x) * 1099511628211ULL; };
  for (int t = 0; t < NTOK; t++) mix(TOKFLOOR[t]);
  mix(FLOORBITS[NTOK]); mix((double)GOAL);
  if (GOAL == 0) mix(2.0); // goal states AUF-then-rotation (older goal-0 tables are wrong)
  char buf[64]; snprintf(buf, sizeof buf, "%s_g%d_%016llx", SETNAME.c_str(), GOAL, (unsigned long long)h);
  return buf;
}
static bool loadBytes(const string &f, vector<uint8_t> &v, size_t N) {
  FILE *fp = fopen(f.c_str(), "rb"); if (!fp) return false;
  v.resize(N); size_t r = fread(v.data(), 1, N, fp); fclose(fp); return r == N;
}
static void saveBytes(const string &f, const vector<uint8_t> &v) {
  string tmp = f + ".tmp" + to_string(getpid());
  FILE *fp = fopen(tmp.c_str(), "wb"); if (!fp) return;
  fwrite(v.data(), 1, v.size(), fp); fclose(fp); rename(tmp.c_str(), f.c_str());
}

static void computeFloors() {
  // least MCC increment of each token in any context: from the simulation's
  // own constants (spelling-search.js mccMinimum, extended to slices); the
  // fuzz test checks the search's floors against exact scores
  for (int t = 0; t < NTOK; t++) {
    const string &n = TOKNAME[t];
    bool two = n.size() > 1 && n.back() == '2';
    char u = (char)toupper(n[0]);
    double q, h;
    if (TOKROT[t]) { MCCMIN[t] = two ? A.rotation * A.dbl : A.rotation; continue; }
    switch (u) {
      case 'R': case 'L': q = A.wristMult; h = A.dbl * A.wristMult; break;
      case 'U': q = min(min(1.0, A.pushMult), 1.15 * A.pushMult); h = A.dbl; break;
      case 'D': q = min(A.ringMult, A.ringMult * A.pushMult); h = A.dbl * A.ringMult; break;
      case 'F': q = min(min(1.0, A.pushMult), min(A.ringMult * A.pushMult, 1.25)); h = min(A.dbl, A.dbl * A.ringMult); break;
      case 'B': q = min(min(1.0, A.ringMult), min(1.15 * A.pushMult, A.ringMult * A.pushMult)); h = min(A.dbl, A.dbl * A.ringMult); break;
      // slices (mccTest's MV_M/E/S cases: the least of their branches; the
      // overwork terms only add)
      case 'M': q = n == "M'" ? 1.0 : A.pushMult; h = A.dbl; break;
      case 'E': case 'S': q = min(A.sesliceMult, A.sesliceMult * A.pushMult); h = A.sesliceMult * A.dbl; break;
      default: q = 0; h = 0;
    }
    // R/r after "R U' R" style: 0.5 back; a U/D pair's second turn: +0.5 only
    double m = two ? h : q;
    if ((u == 'R') && !two) m = max(0.0, m - 0.5);
    if (u == 'U' || u == 'D') m = min(m, 0.5);
    MCCMIN[t] = max(0.0, m);
  }
  for (int t = 0; t < NTOK; t++) TOKFLOOR[t] = ADD[t] + MCCMIN[t] + NAT * FLOORBITS[t];
}

static void buildTables() {
  string key = tableKey();
  static string loaded;
  if (cur && loaded == key) return;
  delete cur; cur = new Tables(); loaded = key;
  // goal states in every frame (a closing rotation of a lead is free; in
  // goal 0 any final rotation is) -- exact: the frames a solution may end in.
  // A goal state is the pattern (AUF) first, then the whole-cube rotation:
  // mul(n, ROT[f]). The other order turns the spatial top layer of a rotated
  // cube, which after an x or z is not the last layer.
  vector<Cubie> G = goalStates(GOAL);
  for (int f = 0; f < 24; f++) {
    if (GOAL != 0 && !YFAM[f]) continue;
    for (auto &n : G) cur->exact.insert(fullKey(fromCubie(mul(n, ROT[f])), f));
  }
  // sources: every goal state in all 24 orientations, plus the ends whose
  // last U costs no MCC (algSpeed's ignoreauf: "... U" before a free
  // closing rotation, "... U D")
  vector<pair<Cubie, double>> srcs;
  double endBits = NAT * FLOORBITS[NTOK];
  for (int f = 0; f < 24; f++) for (auto &n : G) {
    Cubie g = mul(n, ROT[f]);
    srcs.push_back({g, endBits});
    for (int u = 0; u < NTOK; u++) if (TOK_ISU[u]) {
      double cu = TOKFLOOR[u] - MCCMIN[u];
      srcs.push_back({mul(g, invCubie(TOKC[u])), endBits + cu});
      for (int d = 0; d < NTOK; d++) if (TOK_ISD[d])
        srcs.push_back({mul(mul(g, invCubie(TOKC[d])), invCubie(TOKC[u])), endBits + cu + TOKFLOOR[d]});
    }
  }
  vector<pair<size_t, double>> cs, ea, eb;
  for (auto &p : srcs) {
    S s = fromCubie(p.first);
    cs.push_back({cIdx(s.cp, s.tw), p.second}); ea.push_back({eIdx(s.pa, s.oa), p.second}); eb.push_back({eIdx(s.pb, s.ob), p.second});
  }
  int W[MAXT];
  for (int t = 0; t < NTOK; t++) W[t] = max(1, (int)floor(TOKFLOOR[t] / Q));
  vector<int> ct, et;
  for (int t = 0; t < NTOK; t++) { if (TOKCORNERS[t]) ct.push_back(t); if (TOKEDGES[t]) et.push_back(t); }
  string base = tableDir + "/" + key;
  if (!loadBytes(base + "_C.bin", cur->corner, NC)) {
    fprintf(stderr, "building %s corners\n", key.c_str());
    dijkstra(cur->corner, NC, cs, [&](size_t i, auto push) {
      int cp = i / NTW, tw = i % NTW;
      for (int t : ct) { int b = TOKINV[t]; push(cIdx(cpMove[(size_t)cp * MAXT + b], twMove[(size_t)tw * MAXT + b]), W[t]); }
    }, "corners");
    saveBytes(base + "_C.bin", cur->corner);
  }
  auto edgeStep = [&](size_t i, auto push) {
    int pl = i >> 6, o = i & 63;
    for (int t : et) { int b = TOKINV[t]; push(eIdx(plMove[(size_t)pl * MAXT + b], o ^ plFlip[(size_t)pl * MAXT + b]), W[t]); }
  };
  if (!loadBytes(base + "_A.bin", cur->edgeA, NE6)) {
    fprintf(stderr, "building %s edges A\n", key.c_str());
    dijkstra(cur->edgeA, NE6, ea, edgeStep, "edges A");
    saveBytes(base + "_A.bin", cur->edgeA);
  }
  if (!loadBytes(base + "_B.bin", cur->edgeB, NE6)) {
    fprintf(stderr, "building %s edges B\n", key.c_str());
    dijkstra(cur->edgeB, NE6, eb, edgeStep, "edges B");
    saveBytes(base + "_B.bin", cur->edgeB);
  }
}
static inline int hq(const S &s) {
  int a = cur->corner[cIdx(s.cp, s.tw)];
  int b = cur->edgeA[eIdx(s.pa, s.oa)];
  int c = cur->edgeB[eIdx(s.pb, s.ob)];
  return max(a, max(b, c));
}

// ---- ending tables ----------------------------------------------------------------------
// Every ending (suffix) of an alg whose floor is at most SUF_C, walked
// backwards from the goal states in every orientation. A suffix's floor
// counts its tokens' exact additive parts, their least MCC increments (0 for
// a U the MCC drops at the end) and its naturalness bits with the context it
// has (exact from its third token on and for </s>; the least over the missing
// context for the first two), under the set's floor model LMF (the least of
// every case model, entry by entry). An alg's bits (any number b) are at
// most 2^b sequences, so the natural endings are few even when all endings
// are not. Per coordinate: the least floor of an ending that solves from it,
// or "more than SUF_C" (255) -- a bound the pattern databases cannot see.
static double SUF_C = 0;
static vector<double> LMF;
static inline double trif(int a, int b, int w) { return LMF[((size_t)a * (V + 1) + b) * V + w]; }
static double MINB2[MAXT], MINB1[MAXT][MAXT], MINEND1[MAXT], MINEND0;
struct SufTables { vector<uint8_t> c, a, b, j; int cq = 0; long long nodes = 0; };
static inline size_t jIdx(int c4, int e4) { return (size_t)c4 * N4E + e4; }
static SufTables *suf = nullptr;
static string sufBase;
static std::mutex sufMu;

static double suffixFloor(const int *r, int d) {
  // r[0] = the last token, r[d-1] = the first
  double add = 0;
  for (int j = 0; j < d; j++) {
    int t = r[j];
    bool dropped = (j == 0 && TOK_ISU[t]) || (j == 1 && TOK_ISU[t] && TOK_ISD[r[0]]);
    add += ADD[t] + (dropped ? 0 : MCCMIN[t]);
  }
  double bits;
  if (d == 0) bits = MINEND0;
  else {
    bits = d >= 2 ? trif(LMID[r[1]], LMID[r[0]], LM_END) : MINEND1[r[0]];
    bits += MINB2[r[d - 1]];
    if (d >= 2) bits += MINB1[r[d - 1]][r[d - 2]];
    for (int j = d - 3; j >= 0; j--) bits += trif(LMID[r[j + 2]], LMID[r[j + 1]], LMID[r[j]]);
  }
  return add + NAT * bits;
}

template <class Move>
static void sufWalk(vector<uint8_t> &T, vector<vector<size_t>> &buf, size_t ns, Move mv, int *r, int d, long long &nodes) {
  // buf[d]: the coordinates the current ending solves (one per source)
  const size_t *src = buf[d].data();
  size_t *nx = buf[d + 1].data();
  for (int t = 0; t < NTOK; t++) {
    if (d > 0 && TOKFACE[t] == TOKFACE[r[d - 1]]) continue;
    r[d] = t;
    double f = suffixFloor(r, d + 1);
    if (f > SUF_C) continue;
    nodes++;
    const uint8_t q = (uint8_t)floor(f / Q);
    const int b = TOKINV[t];
    for (size_t i = 0; i < ns; i++) { size_t x = mv(src[i], b); nx[i] = x; if (q < T[x]) T[x] = q; }
    sufWalk(T, buf, ns, mv, r, d + 1, nodes);
  }
}

static string tableKey();
static bool loadBytes(const string &f, vector<uint8_t> &v, size_t N);
static void saveBytes(const string &f, const vector<uint8_t> &v);
static void buildSuffixTables() {
  if (SUF_C <= 0) return;
  delete suf; suf = new SufTables();
  suf->cq = (int)floor(SUF_C / Q);
  {
    uint64_t hh = 1469598103934665603ULL;
    for (size_t i = 0; i < LMF.size(); i += 101) { uint64_t x; memcpy(&x, &LMF[i], 8); hh = (hh ^ x) * 1099511628211ULL; }
    char buf[96]; snprintf(buf, sizeof buf, "_E%.2f_%016llx", SUF_C, (unsigned long long)hh);
    string base = tableDir + "/" + tableKey() + buf;
    if (loadBytes(base + "_C.bin", suf->c, NC) && loadBytes(base + "_A.bin", suf->a, NE6) && loadBytes(base + "_B.bin", suf->b, NE6) && loadBytes(base + "_J.bin", suf->j, (size_t)N4C * N4E)) {
      fprintf(stderr, "  endings <= %.1f: cached\n", SUF_C);
      return;
    }
    sufBase = base;
  }
  for (int w = 0; w < NTOK; w++) {
    MINB2[w] = INFINITY; MINEND1[w] = INFINITY;
    for (int a = 0; a <= V; a++) { MINEND1[w] = min(MINEND1[w], trif(a, LMID[w], LM_END)); for (int b = 0; b <= V; b++) MINB2[w] = min(MINB2[w], trif(a, b, LMID[w])); }
    for (int x = 0; x < NTOK; x++) { double m = INFINITY; for (int a = 0; a <= V; a++) m = min(m, trif(a, LMID[w], LMID[x])); MINB1[w][x] = m; }
  }
  MINEND0 = INFINITY;
  for (int a = 0; a <= V; a++) for (int b = 0; b <= V; b++) MINEND0 = min(MINEND0, trif(a, b, LM_END));
  vector<Cubie> G = goalStates(GOAL);
  set<size_t> cs, ea, eb, js;
  for (int f = 0; f < 24; f++) for (auto &n : G) {
    S s = fromCubie(mul(n, ROT[f]));
    cs.insert(cIdx(s.cp, s.tw)); ea.insert(eIdx(s.pa, s.oa)); eb.insert(eIdx(s.pb, s.ob)); js.insert(jIdx(s.c4, s.e4));
  }
  int q0 = (int)floor(NAT * MINEND0 / Q);
  auto t0 = chrono::steady_clock::now();
  // one thread per table (each writes only its own)
  auto run = [&](vector<uint8_t> *T, size_t N, const set<size_t> *src, auto mv) {
    T->assign(N, 255);
    for (auto x : *src) (*T)[x] = min((*T)[x], (uint8_t)q0);
    vector<vector<size_t>> buf(66, vector<size_t>(src->size()));
    buf[0].assign(src->begin(), src->end());
    long long nodes = 0;
    int r[66];
    sufWalk(*T, buf, src->size(), mv, r, 0, nodes);
    std::lock_guard<std::mutex> lk(sufMu);
    suf->nodes += nodes;
  };
  auto cm = [](size_t i, int b) { int cp = i / NTW, tw = i % NTW; return cIdx(cpMove[(size_t)cp * MAXT + b], twMove[(size_t)tw * MAXT + b]); };
  auto em = [](size_t i, int b) { int pl = i >> 6, o = i & 63; return eIdx(plMove[(size_t)pl * MAXT + b], o ^ plFlip[(size_t)pl * MAXT + b]); };
  std::thread ta([&] { run(&suf->a, NE6, &ea, em); });
  std::thread tb([&] { run(&suf->b, NE6, &eb, em); });
  auto jm = [](size_t i, int b) { int c4 = i / N4E, e4 = i % N4E; return jIdx(c4Move[(size_t)c4 * MAXT + b], e4Move[(size_t)e4 * MAXT + b]); };
  std::thread tj([&] { run(&suf->j, (size_t)N4C * N4E, &js, jm); });
  run(&suf->c, NC, &cs, cm);
  ta.join(); tb.join(); tj.join();
  suf->cq = (int)floor(SUF_C / Q);
  double ms = chrono::duration<double, milli>(chrono::steady_clock::now() - t0).count();
  fprintf(stderr, "  endings <= %.1f (joint U-layer table: %zu sources): %lld suffix nodes, %zu+%zu+%zu sources, %.0f ms\n", SUF_C, js.size(), suf->nodes / 4, cs.size(), ea.size(), eb.size(), ms);
  saveBytes(sufBase + "_C.bin", suf->c); saveBytes(sufBase + "_A.bin", suf->a); saveBytes(sufBase + "_B.bin", suf->b); saveBytes(sufBase + "_J.bin", suf->j);
}
static inline int hsq(const S &s) {
  if (!suf) return 0;
  int a = suf->c[cIdx(s.cp, s.tw)], b = suf->a[eIdx(s.pa, s.oa)], c = suf->b[eIdx(s.pb, s.ob)];
  int m = max(a, max(b, c));
  return m == 255 ? suf->cq : m;
}

// ---- prefix floors ----------------------------------------------------------------------
// The least score of any alg that starts with path[0..n): min over the two
// readings llScore can give it -- no lead (H2), or a lead rotation path[0]
// closed by its inverse at the end (H1: +lead, path[0] and the closing token
// leave the MCC and the naturalness model).
static double U_ALLOW = 0; // a leading U the MCC drops (depth <= 3)

// the tokens of p[0..n) that are sure to be scored: all but a free closing
// rotation. (In goal 0 llScore also drops trailing rotations; the search
// never ends on one -- acceptsEnd -- since the alg without them scores the
// same and also solves, so every other rotation it outputs is scored.)
static inline int scoredLength(const int *p, int n, bool closingFree) {
  if (closingFree && n > 0) n--;
  return n;
}
// may an alg end with p[n-1]? (never on an AUF; in goal 0 never on a
// rotation that llScore would drop: one that is not a lead's closing, or
// one right before the closing)
static inline bool acceptsEnd(const int *p, int n) {
  int t = p[n - 1];
  if (TOKPUREU[t]) return false;
  if (GOAL != 0) return true;
  bool closing = n >= 3 && TOKROT[p[0]] && !TOKROT[p[1]] && t == TOKINV[p[0]];
  if (TOKROT[t] && !closing) return false;
  if (closing && TOKROT[p[n - 2]]) return false;
  return true;
}
static double mccPart(const int *p, int n, bool closingFree) {
  // p[0..n): the body so far (no lead); closingFree: p[n-1] may be the free closing rotation
  n = scoredLength(p, n, closingFree);
  static thread_local vector<mcc::MccTok> seq;
  seq.clear();
  bool app[66];
  for (int i = 0; i < n; i++) {
    app[i] = !((i == 0 && TOK_ISU[p[0]]) || (i == 1 && TOK_ISD[p[0]] && TOK_ISU[p[1]])); // leading U / "D U": the U dropped
    if (app[i]) seq.push_back(MT[p[i]]);
  }
  int k = (int)seq.size();
  // the end may yet drop a U: "... U" (before a closing rotation), "... U D"
  if (n >= 1 && TOK_ISU[p[n - 1]]) k -= app[n - 1];
  else if (n >= 2 && TOK_ISD[p[n - 1]] && TOK_ISU[p[n - 2]]) k -= app[n - 1] + app[n - 2];
  return mccFloor(seq.data(), k);
}
static double lmPart(const int *p, int n, bool closingFree) {
  n = scoredLength(p, n, closingFree);
  int a = V, b = V; double total = 0;
  for (int i = 0; i < n; i++) { int w = LMID[p[i]]; total += tri(a, b, w); a = b; b = w; }
  return total;
}
static double prefixFloor(const int *path, int n) {
  double add = 0;
  for (int i = 0; i < n; i++) add += ADD[path[i]];
  double h2 = add + mccPart(path, n, false) + NAT * lmPart(path, n, false);
  double best = h2;
  if (n >= 1 && TOKROT[path[0]] && (n == 1 || !TOKROT[path[1]])) {
    bool closing = n >= 3 && path[n - 1] == TOKINV[path[0]];
    double h1 = LEADC + add + mccPart(path + 1, n - 1, closing) + NAT * lmPart(path + 1, n - 1, closing);
    best = min(best, h1);
  }
  return best;
}

// ---- exact endings -----------------------------------------------------------------------
// The ending tables above see the corners and the two edge halves apart: a
// natural ending that solves the corners alone bounds a state that is far
// from solved. This one keys the exact state (and frame): every state a
// natural ending of floor <= FULL_C solves, with the least such floor; any
// other state needs more than FULL_C. FULL_C is the largest (0.5 steps) whose
// endings x goal states fit FULL_BUDGET entries.
static double FULL_C = 0; static long long FULL_BUDGET = 40000000;
static vector<uint64_t> fullSlots; static uint64_t fullMask = 0; static int fullCq = 0;
static int NFINV[MAXF][MAXT];
static inline uint64_t fullSlotKey(uint64_t k) { return (k | 1) & ~0xFFULL; }  // never 0
static inline void fullInsert(uint64_t k, uint8_t q) {
  uint64_t key = fullSlotKey(k), i = (k * 0x9E3779B97F4A7C15ULL) >> 20 & fullMask;
  for (;;) {
    uint64_t &v = fullSlots[i];
    if (v == 0) { v = key | q; return; }
    if ((v & ~0xFFULL) == key) { if (q < (v & 0xFF)) v = key | q; return; }
    i = (i + 1) & fullMask;
  }
}
static inline int fullLookup(uint64_t k) {
  if (fullSlots.empty()) return 0;
  uint64_t key = fullSlotKey(k), i = (k * 0x9E3779B97F4A7C15ULL) >> 20 & fullMask;
  for (;;) {
    uint64_t v = fullSlots[i];
    if (v == 0) return fullCq;
    if ((v & ~0xFFULL) == key) return (int)(v & 0xFF);
    i = (i + 1) & fullMask;
  }
}
static long long countEndings(double C, int *r, int d) {
  long long n = 0;
  for (int t = 0; t < NTOK; t++) {
    if (d > 0 && TOKFACE[t] == TOKFACE[r[d - 1]]) continue;
    r[d] = t;
    if (suffixFloor(r, d + 1) > C) continue;
    n += 1 + countEndings(C, r, d + 1);
    if (n > (1LL << 40)) return n;
  }
  return n;
}
struct FS { S s; int f; };
static void fullWalk(vector<vector<FS>> &buf, size_t ns, int *r, int d) {
  const FS *src = buf[d].data();
  FS *nx = buf[d + 1].data();
  for (int t = 0; t < NTOK; t++) {
    if (d > 0 && TOKFACE[t] == TOKFACE[r[d - 1]]) continue;
    r[d] = t;
    double f = suffixFloor(r, d + 1);
    if (f > FULL_C) continue;
    const uint8_t q = (uint8_t)floor(f / Q);
    const int b = TOKINV[t];
    for (size_t i = 0; i < ns; i++) {
      nx[i].s = applyTok(src[i].s, b); nx[i].f = NFINV[src[i].f][t];
      fullInsert(fullKey(nx[i].s, nx[i].f), q);
    }
    fullWalk(buf, ns, r, d + 1);
  }
}
static void buildFullEndings() {
  if (FULL_BUDGET <= 0 || LMF.empty()) return;
  for (int f = 0; f < 24; f++) for (int t = 0; t < NTOK; t++) NFINV[NF[f][t]][t] = f;
  vector<Cubie> G = goalStates(GOAL);
  vector<FS> src;
  { unordered_set<uint64_t> seenK;
    for (int f = 0; f < 24; f++) for (auto &n : G) { FS x{fromCubie(mul(n, ROT[f])), f}; if (seenK.insert(fullKey(x.s, x.f)).second) src.push_back(x); } }
  int r[66];
  double C = 10; long long n = countEndings(C, r, 0);
  for (;;) {
    long long m = countEndings(C + 0.5, r, 0);
    if ((m + 1) * (long long)src.size() > FULL_BUDGET || C + 0.5 > 63) break;
    C += 0.5; n = m;
  }
  FULL_C = C; fullCq = (int)floor(C / Q);
  long long entries = (n + 1) * (long long)src.size();
  uint64_t cap = 1; while (cap < (uint64_t)(entries * 3 / 2 + 16)) cap <<= 1;
  fullSlots.assign(cap, 0); fullMask = cap - 1;
  auto t0 = chrono::steady_clock::now();
  const uint8_t q0 = (uint8_t)floor(NAT * MINEND0 / Q);
  for (auto &x : src) fullInsert(fullKey(x.s, x.f), q0);
  vector<vector<FS>> buf(66, vector<FS>(src.size()));
  buf[0] = src;
  fullWalk(buf, src.size(), r, 0);
  size_t used = 0; for (auto v : fullSlots) used += v != 0;
  fprintf(stderr, "  exact endings <= %.1f: %lld endings x %zu goal states, %zu states, %.0f MB, %.0f ms\n", FULL_C, n, src.size(), used, cap * 8 / 1e6, chrono::duration<double, milli>(chrono::steady_clock::now() - t0).count());
}

// ---- the same floors, kept up to date token by token ------------------------------
// prefixFloor recomputes from scratch (the reference, used by the checks);
// the search keeps one Stream per reading (H2: the whole path, H1: after a
// lead) with the naturalness context and the MCC simulation's settled rounds,
// so a child only simulates the round it is in. Equal to prefixFloor
// (checked by CHECKINC): the rounds a parent settled stay settled, as the
// part of the sequence the floor uses never shrinks along a path.
struct MState { int off = 0, nst = 0; mcc::MccStart st[9]; };
struct Stream {
  mcc::MccTok seq[66]; bool app[66]; int len[66]; int tok[66];
  double bits[66]; int ca[66], cb[66];
  MState ms[66];
  void reset() {
    len[0] = 0; bits[0] = 0; ca[0] = cb[0] = V;
    auto d = defaultStarts(); ms[0].off = 0; ms[0].nst = d.size();
    for (size_t i = 0; i < d.size(); i++) ms[0].st[i] = d[i];
  }
  // token t as the stream's i-th
  inline void push(int i, int t) {
    tok[i] = t;
    bool a = !((i == 0 && TOK_ISU[t]) || (i == 1 && TOK_ISD[tok[0]] && TOK_ISU[t]));
    app[i] = a; len[i + 1] = len[i] + (a ? 1 : 0);
    if (a) seq[len[i]] = MT[t];
    bits[i + 1] = bits[i] + tri(ca[i], cb[i], LMID[t]); ca[i + 1] = cb[i]; cb[i + 1] = LMID[t];
  }
  // the MCC floor of the stream's first m tokens (the last one a free
  // closing rotation if `closing`), from the state settled at m - 1
  double mcc(int m, bool closing) {
    int e = closing ? m - 1 : m;
    int k = len[e];
    if (e >= 1 && TOK_ISU[tok[e - 1]]) k -= app[e - 1];
    else if (e >= 2 && TOK_ISD[tok[e - 1]] && TOK_ISU[tok[e - 2]]) k -= app[e - 1] + app[e - 2];
    MState st = ms[m > 0 ? m - 1 : 0];
    double out;
    if (k <= 0) { ms[m] = st; return 0; }
    static thread_local vector<mcc::MccTest> tests;
    static thread_local vector<mcc::MccStart> nx;
    for (int guard = 0;; guard++) {
      if (guard > 1000) { out = 0; break; }
      if (st.off >= k) { double m2 = INFINITY; for (int i = 0; i < st.nst; i++) m2 = min(m2, st.st[i].speed); out = m2 - 0.05; break; }
      tests.clear();
      bool live = false, never = false;
      for (int i = 0; i < st.nst; i++) {
        tests.push_back(mcc::mccTest(seq + st.off, k - st.off, k - st.off, st.st[i].l, st.st[i].r, st.st[i].speed, A));
        if (tests.back().j == -2) never = true;
        if (tests.back().j == -1) live = true;
      }
      if (never) { out = INFINITY; break; }
      if (live) {
        double m2 = INFINITY;
        for (auto &t : tests) if (t.j == -1 || t.j == k - st.off) m2 = min(m2, t.speed);
        out = m2 - 0.05; break;
      }
      mcc::MccTest best = pickBest(tests);
      nextStarts(best, seq, st.off, nx);
      st.off += best.j; st.nst = nx.size();
      for (size_t i = 0; i < nx.size(); i++) st.st[i] = nx[i];
    }
    ms[m] = st;
    return out;
  }
};
static bool YSYM = false;   // F2L solved in every case: a leading y is an AUF (dominated)
static bool CHECKINC = false;
static long long incChecked = 0, incBad = 0;
static int hGoalMax = 255;

// ---- search ---------------------------------------------------------------------------
// Threads take (start, first token, second token) units from a shared
// counter; the bound and the list are shared (the bound only falls).
static thread_local int path[64];
static thread_local long long nodes;
static thread_local int startIdx;
static thread_local long long expanded = 0;
static thread_local Stream H2s, H1s;
static thread_local double addS[66];
static thread_local bool alive2[66], alive1[66];
static thread_local double lastF;
static int topN, maxDepth;
static std::atomic<double> bound{0};
struct Sol { double score; int start; string alg; };
static vector<Sol> sols;           // within the bound
static unordered_set<string> seen;
static std::mutex solMu;
static bool DUPSTAT = false;
static long long NODECAP = 0;
static unordered_set<uint64_t> dupState, dupCtx;
static std::atomic<bool> capped{false};
static std::atomic<long long> nodesAll{0};
static int THREADS = 4;
static double MARGIN = 16, TIMELIMIT = 0;
static chrono::steady_clock::time_point deadline = chrono::steady_clock::time_point::max();
static vector<S> traceStarts;
// one table read per piece group: max(pattern database, ending table)
static vector<uint8_t> Mc, Ma, Mb;
static bool merged = false;

static string algString(int n) { string s; for (int i = 0; i < n; i++) { if (i) s += ' '; s += TOKNAME[path[i]]; } return s; }

static void tightenLocked() {
  // keep the best topN; once there are topN, the bound is the worst of them
  if ((int)sols.size() < topN) return;
  sort(sols.begin(), sols.end(), [](const Sol &a, const Sol &b) { return a.score < b.score || (a.score == b.score && a.alg < b.alg); });
  if ((int)sols.size() > topN) {
    for (size_t i = topN; i < sols.size(); i++) seen.erase(sols[i].alg);
    sols.resize(topN);
  }
  double b = bound.load();
  if (sols.back().score < b) bound.store(sols.back().score);
}

static inline int hm(const S &u) {
  int jv = 0;
  if (suf && !suf->j.empty()) { jv = suf->j[jIdx(u.c4, u.e4)]; if (jv == 255) jv = suf->cq; }
  if (merged) return max(jv, (int)max(Mc[cIdx(u.cp, u.tw)], max(Ma[eIdx(u.pa, u.oa)], Mb[eIdx(u.pb, u.ob)])));
  return max(jv, max(hq(u), hsq(u)));
}

// one child: the checks, the floors, a goal; true if the search goes on below it
static inline bool enter(const S &s, int frame, int g, int t, S &u, int &nf) {
  if (g > 0 && TOKFACE[t] == TOKFACE[path[g - 1]]) return false; // one layer twice in a row
  if (g == 0 && TOKPUREU[t]) return false;                        // the pre-AUF is the start's
  if (g == 0 && YSYM && TOKFACE[t] == 'y') return false;          // = the same alg from another pre-AUF, dearer
  nodes++;
  u = applyTok(s, t);
  nf = NF[frame][t];
  int h = hm(u);
  if (!fullSlots.empty()) { int hf = fullLookup(fullKey(u, nf)); if (hf > h) h = hf; }
  const int n = g + 1;
  const double hc = h * Q - (n <= 3 ? U_ALLOW : 0);
  const double add = addS[g] + ADD[t];
  const double B = bound.load(std::memory_order_relaxed) + 1e-9;
  if (add - 0.05 + hc > B) return false;
  path[g] = t;
  // each reading: its cheap part first, the MCC simulation only if that
  // leaves room; a reading whose floor + bound passes the bound is dead for
  // the whole subtree (every completion read that way scores above it)
  const double room = B - hc;
  double f = INFINITY;
  bool a2 = false, a1 = false;
  if (alive2[g]) {
    H2s.push(g, t);
    double c = add + NAT * H2s.bits[n];
    if (c - 0.05 <= room) { double f2 = c + H2s.mcc(n, false); if (f2 <= room) { f = f2; a2 = true; } }
  }
  if (alive1[g] && TOKROT[path[0]] && (n == 1 || !TOKROT[path[1]])) {
    double f1 = INFINITY;
    if (n == 1) { H1s.reset(); f1 = LEADC + add; }
    else {
      H1s.push(n - 2, t);
      bool closing = n >= 3 && t == TOKINV[path[0]];
      double c = LEADC + add + NAT * (closing ? H1s.bits[n - 2] : H1s.bits[n - 1]);
      if (c - 0.05 <= room) f1 = c + H1s.mcc(n - 1, closing);
    }
    if (f1 <= room) { f = min(f, f1); a1 = true; }
  }
  if (!a2 && !a1) return false;
  alive2[n] = a2; alive1[n] = a1;
  if (CHECKINC && (nodes & 63) == 0) {
    double ref = prefixFloor(path, n);
    std::lock_guard<std::mutex> lk(solMu);
    incChecked++;
    bool h1App = TOKROT[path[0]] && (n == 1 || !TOKROT[path[1]]);
    bool all = (a2 || !alive2[g]) && (a1 || !h1App || !alive1[g]) && alive2[g] && (!h1App || alive1[g]);
    if (all ? fabs(ref - f) > 1e-9 : f < ref - 1e-9) { incBad++; if (incBad <= 5) fprintf(stderr, "INC %s: incremental %.6f, reference %.6f\n", algString(n).c_str(), f, ref); }
  }
  if (f + hc > B) return false;
  lastF = f + hc;
  if (h <= hGoalMax && cur->exact.count(fullKey(u, nf)) && acceptsEnd(path, n)) {
    // goal 0 accepts any final frame (llScore drops a final rotation); what
    // the site shows ends with U on top: a frame off the y family gets the
    // rotation that brings it back (free: llScore drops it, so the output
    // scores as read, >= the floors). A lead's closing that ends off the y
    // family is not taken (appending would change how llScore reads it).
    vector<int> out(path, path + n);
    bool take = true;
    if (!YFAM[nf]) {
      bool closing = n >= 3 && TOKROT[path[0]] && !TOKROT[path[1]] && t == TOKINV[path[0]];
      int fix = -1;
      for (int r = 0; r < NTOK && fix < 0; r++) if (TOKROT[r] && YFAM[NF[nf][r]]) fix = r;
      if (closing || fix < 0) take = false; else out.push_back(fix);
    }
    double sc = take ? exactScore(out) : INFINITY;
    if (sc <= bound.load() + 1e-9) {
      string a; for (size_t i = 0; i < out.size(); i++) { if (i) a += ' '; a += TOKNAME[out[i]]; }
      std::lock_guard<std::mutex> lk(solMu);
      if (!seen.count(a)) { seen.insert(a); sols.push_back({sc, startIdx, a}); tightenLocked(); }
    }
  }
  if (DUPSTAT) { expanded++; if (dupState.size() < 60000000) {
    uint64_t k = fullKey(u, nf);
    dupState.insert(k);
    dupCtx.insert(k * 0x100000001B3ULL ^ ((uint64_t)t * 64 + (g > 0 ? path[g - 1] : 63)));
  } }
  if (NODECAP && nodesAll.load(std::memory_order_relaxed) + nodes > NODECAP) { capped = true; return false; }
  if ((nodes & 4095) == 0 && chrono::steady_clock::now() > deadline) { capped = true; return false; }
  addS[n] = add;
  return n < maxDepth;
}

static void dfs(const S &s, int frame, int g) {
  for (int t = 0; t < NTOK; t++) {
    S u; int nf;
    if (enter(s, frame, g, t, u, nf)) dfs(u, nf, g + 1);
    if (capped) return;
  }
}

static void searchBand(const vector<S> &starts) {
  // units: (start, first token, second token); a unit re-enters its first
  // token (cheap), so a one-token goal is seen once per unit (the list dedupes)
  vector<array<int, 3>> units;
  for (int i = 0; i < (int)starts.size(); i++) for (int a = 0; a < NTOK; a++) for (int b = 0; b < NTOK; b++) if (TOKFACE[a] != TOKFACE[b]) units.push_back({i, a, b});
  // the most promising first two tokens first: good algs early pull the
  // bound down sooner once there are topN; dead units are dropped
  {
    vector<pair<double, array<int, 3>>> keyed;
    int la = -1, li = -1; S u0; int f0 = 0; bool ok0 = false;
    for (auto &un : units) {
      auto [i, a, b] = un;
      if (i != li || a != la) {
        li = i; la = a; startIdx = i; H2s.reset(); addS[0] = 0; alive2[0] = alive1[0] = true;
        ok0 = enter(starts[i], 0, 0, a, u0, f0);
      }
      if (!ok0) continue;
      S u1; int f1;
      if (enter(u0, f0, 1, b, u1, f1)) keyed.push_back({lastF, un});
    }
    stable_sort(keyed.begin(), keyed.end(), [](auto &x, auto &y) { return x.first < y.first; });
    units.clear();
    for (auto &k : keyed) units.push_back(k.second);
  }
  std::atomic<size_t> next{0};
  int nt = DUPSTAT ? 1 : max(1, THREADS);
  auto work = [&]() {
    nodes = 0;
    for (;;) {
      size_t k = next.fetch_add(1);
      if (k >= units.size() || capped) break;
      auto [i, a, b] = units[k];
      startIdx = i; H2s.reset(); addS[0] = 0; alive2[0] = alive1[0] = true;
      S u0, u1; int f0 = 0, f1 = 0;
      if (!enter(starts[i], 0, 0, a, u0, f0)) continue;
      if (!enter(u0, f0, 1, b, u1, f1)) continue;
      dfs(u1, f1, 2);
    }
    nodesAll += nodes;
  };
  vector<std::thread> th;
  for (int k = 1; k < nt; k++) th.emplace_back(work);
  work();
  for (auto &x : th) x.join();
}

static void runCase(const string &id, const vector<S> &starts, double seedBound) {
  buildTables();
  if (suf && !merged) {
    Mc.resize(NC); Ma.resize(NE6); Mb.resize(NE6);
    auto mergeOne = [&](vector<uint8_t> &M, const vector<uint8_t> &P, const vector<uint8_t> &E) {
      for (size_t i = 0; i < M.size(); i++) { int e = E[i] == 255 ? suf->cq : E[i]; M[i] = (uint8_t)max((int)P[i], e); }
    };
    mergeOne(Mc, cur->corner, suf->c); mergeOne(Ma, cur->edgeA, suf->a); mergeOne(Mb, cur->edgeB, suf->b);
    merged = true;
  }
  auto t0 = chrono::steady_clock::now();
  nodesAll = 0; sols.clear(); seen.clear(); capped = false;
  int h0 = 999;
  for (auto &s : starts) h0 = min(h0, max(hm(s), fullSlots.empty() ? 0 : fullLookup(fullKey(s, 0))));
  {
    // the largest bound any goal state has: deeper nodes skip the goal lookup
    hGoalMax = 0;
    vector<Cubie> G = goalStates(GOAL);
    for (int f = 0; f < 24; f++) for (auto &n : G) { S x = fromCubie(mul(n, ROT[f])); hGoalMax = max(hGoalMax, max(hm(x), fullSlots.empty() ? 0 : fullLookup(fullKey(x, f)))); }
  }
  // Bands up to the first alg (the best: the band before held none); then
  // one pass to best + MARGIN, keeping at most topN (the bound falls to the
  // topN-th). `complete`: every alg scoring at most this is in the list.
  double b = seedBound > 0 ? seedBound : max(0.0, h0 * Q - U_ALLOW);
  const double STEP = 2.0;
  double complete = -1, best = -1;
  deadline = TIMELIMIT > 0 ? chrono::steady_clock::now() + chrono::milliseconds((long long)(TIMELIMIT * 1000)) : chrono::steady_clock::time_point::max();
  auto band = [&](double bb) {
    bound = bb;
    long long before = nodesAll;
    searchBand(starts);
    double ms = chrono::duration<double, milli>(chrono::steady_clock::now() - t0).count();
    printf("BAND %.2f found %zu nodes %lld ms %.0f%s\n", bb, sols.size(), nodesAll - before, ms, capped ? " (stopped)" : "");
    if (DUPSTAT) { printf("DUP band nodes %lld, expanded %lld, distinct positions %zu, distinct position+last two %zu\n", nodesAll - before, expanded, dupState.size(), dupCtx.size()); dupState.clear(); dupCtx.clear(); expanded = 0; }
    if (CHECKINC) printf("CHECKINC %lld checked, %lld differ\n", incChecked, incBad);
    fflush(stdout);
    if (!capped) complete = (int)sols.size() >= topN ? bound.load() : bb;
  };
  for (;;) {
    sols.clear(); seen.clear();
    band(b);
    if (capped || !sols.empty() || b > 400) break;
    b += STEP;
  }
  if (!sols.empty()) {
    for (auto &x : sols) best = best < 0 ? x.score : min(best, x.score);
    double target = best + MARGIN;
    if (!capped && (int)sols.size() < topN && target > b) { band(target); }
    // only what is within the margin
    vector<Sol> keep;
    for (auto &x : sols) if (x.score <= target + 1e-9) keep.push_back(x);
    sols.swap(keep);
    if (complete > target) complete = target;
  }
  sort(sols.begin(), sols.end(), [](const Sol &a, const Sol &b) { return a.score < b.score || (a.score == b.score && a.alg < b.alg); });
  if ((int)sols.size() > topN) sols.resize(topN);
  double ms = chrono::duration<double, milli>(chrono::steady_clock::now() - t0).count();
  printf("CASE %s %zu %.4f %.4f %lld %.0f %.2f %d\n", id.c_str(), sols.size(), sols.empty() ? -1.0 : sols[0].score, complete, (long long)nodesAll, ms, h0 * Q, capped ? 1 : 0);
  for (auto &x : sols) printf("S %.6f %d %s\n", x.score, x.start, x.alg.c_str());
  printf("END %s\n", id.c_str());
  fflush(stdout);
}

// ---- checks -----------------------------------------------------------------------------
static int tokenId(const string &n) { for (int t = 0; t < NTOK; t++) if (TOKNAME[t] == n) return t; return -1; }

static void checkOne(const vector<int> &p, double ex, long long &checked, long long &bad, long long &badH, long long &badS, double &worst, double &worstH, double &worstS);
static void fuzz(long long n, unsigned seed) {
  mt19937 rng(seed);
  long long checked = 0, bad = 0, badH = 0, badS = 0; double worst = 0, worstH = 0, worstS = 0;
  vector<int> common;
  for (int t = 0; t < NTOK; t++) common.push_back(t);
  for (long long k = 0; k < n; k++) {
    int len = 1 + rng() % 16;
    vector<int> p;
    // biased toward RUF-ish tokens (where real algs live), with any token possible
    while ((int)p.size() < len) {
      int t;
      if (rng() % 3) { static const char *F[] = {"R", "R'", "R2", "U", "U'", "U2", "F", "F'", "r", "r'", "D", "D'", "L", "L'", "M'", "M", "M2", "x", "x'", "y"}; t = tokenId(F[rng() % 20]); }
      else t = common[rng() % common.size()];
      if (!p.empty() && TOKFACE[t] == TOKFACE[p.back()]) continue;
      p.push_back(t);
    }
    if (rng() % 4 == 0 && p.size() >= 3) { int r = tokenId(string(1, "xz"[rng() % 2]) + (rng() % 2 ? "'" : "")); p[0] = r; if (TOKROT[p[1]]) p[1] = tokenId("R"); p.back() = TOKINV[r]; }
    if (TOKPUREU[p[0]] || !acceptsEnd(p.data(), p.size())) continue;
    double ex = exactScore(p);
    if (std::isnan(ex)) continue;
    checkOne(p, ex, checked, bad, badH, badS, worst, worstH, worstS);
  }
  printf("FUZZ checked %lld prefixes, %lld floors above the exact score (worst %.3f), %lld floor+token floors above (worst %.3f), %lld floor+ending floors above (worst %.3f)\n", checked, bad, worst, badH, worstH, badS, worstS);
  fflush(stdout);
}
static void checkOne(const vector<int> &p, double ex, long long &checked, long long &bad, long long &badH, long long &badS, double &worst, double &worstH, double &worstS) {
  {
    // the positions llScore scores (as exactScore reads them) and the U the
    // MCC drops at the end, for the tables' part: what the rest costs at least
    int m = p.size(), lo = 0, hi = m;
    if (m > 2 && TOKROT[p[0]] && !TOKROT[p[1]] && p.back() == TOKINV[p[0]]) { lo = 1; hi = m - 1; }
    if (GOAL == 0) while (hi - lo > 1 && TOKROT[p[hi - 1]]) hi--;
    int dropEnd = -1;
    if (hi - lo >= 1 && TOK_ISU[p[hi - 1]]) dropEnd = hi - 1;
    else if (hi - lo >= 2 && TOK_ISD[p[hi - 1]] && TOK_ISU[p[hi - 2]]) dropEnd = hi - 2;
    for (int i = 1; i <= (int)p.size(); i++) {
      double f = prefixFloor(p.data(), i);
      double tail = NAT * FLOORBITS[NTOK];
      for (int j = max(i, lo); j < hi; j++) tail += TOKFLOOR[p[j]] - (j == dropEnd ? MCCMIN[p[j]] : 0);
      double fh = f + tail - (i <= 3 ? U_ALLOW : 0);
      if (!LMF.empty()) {
        int rr[64], d = 0;
        for (int j = hi - 1; j >= max(i, lo); j--) rr[d++] = p[j];
        double fs = f + suffixFloor(rr, d) - (i <= 3 ? U_ALLOW : 0);
        if (fs > ex + 1e-9) { badS++; if (fs - ex > worstS) worstS = fs - ex; if (badS <= 10) { string s; for (int t : p) s += TOKNAME[t] + " "; fprintf(stderr, "floor+ending %.3f > exact %.3f at %d: %s\n", fs, ex, i, s.c_str()); } }
      }
      checked++;
      if (f > ex + 1e-9) { bad++; if (f - ex > worst) worst = f - ex; if (bad <= 10) { string s; for (int t : p) s += TOKNAME[t] + " "; fprintf(stderr, "floor %.3f > exact %.3f at %d: %s\n", f, ex, i, s.c_str()); } }
      else if (fh > ex + 1e-9) { badH++; if (fh - ex > worstH) worstH = fh - ex; if (badH <= 10) { string s; for (int t : p) s += TOKNAME[t] + " "; fprintf(stderr, "floor+tail %.3f > exact %.3f at %d: %s\n", fh, ex, i, s.c_str()); } }
    }
  }
}

int main() {
  ios::sync_with_stdio(false);
  string tok;
  bool moveTables = false;
  while (cin >> tok) {
    if (tok == "TOKEN") {
      int i; string name; cin >> i >> name >> TOKAXIS[i] >> TOKPUREU[i];
      TOKC[i] = readCubie(cin); TOKNAME[i] = name; NTOK = max(NTOK, i + 1);
      TOKFACE[i] = name[0];
      TOKROT[i] = name[0] == 'x' || name[0] == 'y' || name[0] == 'z';
      TOK_ISU[i] = name[0] == 'U';
      TOK_ISD[i] = name[0] == 'D' || name[0] == 'd';
      MT[i] = mcc::mccVocab().tok(name);
    } else if (tok == "FRAME") {
      int f, y; cin >> f >> y; YFAM[f] = y; ROT[f] = readCubie(cin);
    } else if (tok == "NF") {
      int f, t; cin >> f >> t; cin >> NF[f][t];
    } else if (tok == "TABLES") {
      cin >> tableDir; mkdir(tableDir.c_str(), 0755);
    } else if (tok == "PARAMS") {
      cin >> SETNAME >> GOAL;
      cin >> A.wristMult >> A.pushMult >> A.ringMult >> A.destabilize >> A.addRegrip >> A.dbl >> A.sesliceMult >> A.overWorkMult >> A.moveblock >> A.rotation;
      cin >> LEFT >> LEADC >> MOVE >> NAT;
      for (int t = 0; t < NTOK; t++) cin >> PEN[t];
      for (int t = 0; t < NTOK; t++) {
        string inv = TOKNAME[t].back() == '\'' ? TOKNAME[t].substr(0, TOKNAME[t].size() - 1) : TOKNAME[t].back() == '2' ? TOKNAME[t] : TOKNAME[t] + "'";
        TOKINV[t] = tokenId(inv);
        ADD[t] = PEN[t] + ((TOKFACE[t] == 'L' || TOKFACE[t] == 'l') ? LEFT : 0) + (TOKROT[t] ? 0 : MOVE);
      }
      if (!moveTables) { buildMoveTables(); moveTables = true; }
    } else if (tok == "LM") {
      string file; cin >> file;
      // vocabulary: js/script.js NATURAL_VOCAB
      vector<string> voc;
      for (char f : string("UDFBRLudfbrlMESxyz")) for (const char *s : {"", "'", "2"}) voc.push_back(string(1, f) + s);
      voc.push_back("</s>");
      V = voc.size(); LM_END = V - 1;
      for (int t = 0; t < NTOK; t++) { LMID[t] = -1; for (int k = 0; k < V; k++) if (voc[k] == TOKNAME[t]) LMID[t] = k; }
      size_t N = (size_t)(V + 1) * (V + 1) * V;
      LM.resize(N);
      FILE *fp = fopen(file.c_str(), "rb");
      if (!fp || fread(LM.data(), sizeof(double), N, fp) != N) { fprintf(stderr, "LM %s: unreadable\n", file.c_str()); exit(1); }
      fclose(fp);
      if (!LMF.empty()) for (size_t i = 0; i < N; i++) if (LMF[i] > LM[i] + 1e-12) { fprintf(stderr, "LM %s: below the set's floor model at %zu\n", file.c_str(), i); exit(2); }
      // the tables' floors must be below this model's least bits
      for (int t = 0; t <= NTOK; t++) {
        int w = t < NTOK ? LMID[t] : LM_END;
        double m = INFINITY;
        for (int a = 0; a <= V; a++) for (int b = 0; b <= V; b++) m = min(m, tri(a, b, w));
        if (m + 1e-12 < FLOORBITS[t]) { fprintf(stderr, "LM %s: token %d least bits %.4f below the tables' floor %.4f\n", file.c_str(), t, m, FLOORBITS[t]); exit(2); }
      }
    } else if (tok == "FLOORLM") {
      string file; cin >> file;
      size_t N = (size_t)(V + 1) * (V + 1) * V;
      LMF.resize(N);
      FILE *fp = fopen(file.c_str(), "rb");
      if (!fp || fread(LMF.data(), sizeof(double), N, fp) != N) { fprintf(stderr, "FLOORLM %s: unreadable\n", file.c_str()); exit(1); }
      fclose(fp);
      for (size_t i = 0; i < N; i++) if (LMF[i] > LM[i] + 1e-12) { fprintf(stderr, "FLOORLM above the case model at %zu\n", i); exit(2); }
    } else if (tok == "SUFFIX") {
      cin >> SUF_C;
      buildSuffixTables();
    } else if (tok == "FULL") {
      cin >> FULL_BUDGET;
      buildFullEndings();
    } else if (tok == "FLOORBITS") {
      for (int t = 0; t <= NTOK; t++) cin >> FLOORBITS[t];
      computeFloors();
      U_ALLOW = 0; for (int t = 0; t < NTOK; t++) if (TOK_ISU[t]) U_ALLOW = max(U_ALLOW, MCCMIN[t]);
    } else if (tok == "SCORE") {
      string line; getline(cin, line);
      istringstream ss(line); string w; vector<int> p;
      while (ss >> w) p.push_back(tokenId(w));
      printf("SCORE %.17g\n", exactScore(p)); fflush(stdout);
    } else if (tok == "CHECKALG") {
      string line; getline(cin, line);
      istringstream ss(line); string w; vector<int> p; bool ok = true;
      while (ss >> w) { int t = tokenId(w); if (t < 0) ok = false; p.push_back(t); }
      static long long c = 0, b1 = 0, b2 = 0, b3 = 0; static double w1 = 0, w2 = 0, w3 = 0;
      if (ok && !p.empty() && !TOKPUREU[p[0]] && acceptsEnd(p.data(), p.size())) {
        bool sameFace = false; for (size_t i = 1; i < p.size(); i++) if (TOKFACE[p[i]] == TOKFACE[p[i - 1]]) sameFace = true;
        double ex = exactScore(p);
        if (!sameFace && !std::isnan(ex)) checkOne(p, ex, c, b1, b2, b3, w1, w2, w3);
      }
      if (line.find("#END") != string::npos || p.empty()) { printf("CHECKALG %lld prefixes, %lld %lld %lld above\n", c, b1, b2, b3); fflush(stdout); }
    } else if (tok == "FUZZ") {
      long long n; unsigned seed; cin >> n >> seed; fuzz(n, seed);
    } else if (tok == "MARGIN") {
      cin >> MARGIN;
    } else if (tok == "TIMELIMIT") {
      cin >> TIMELIMIT;
    } else if (tok == "THREADS") {
      cin >> THREADS;
    } else if (tok == "YSYM") {
      cin >> YSYM;
    } else if (tok == "CHECKINC") {
      cin >> CHECKINC;
    } else if (tok == "DUPSTAT") {
      cin >> DUPSTAT;
    } else if (tok == "NODECAP") {
      cin >> NODECAP;
    } else if (tok == "TRACESTARTS") {
      int n; cin >> n; traceStarts.clear();
      for (int i = 0; i < n; i++) traceStarts.push_back(fromCubie(readCubie(cin)));
    } else if (tok == "TRACE") {
      // each prefix of an alg: its floor, the tables' bounds, floor + bound
      buildTables();
      string line; getline(cin, line);
      istringstream ss(line); string w; vector<int> p;
      while (ss >> w) p.push_back(tokenId(w));
      for (int st = 0; st < (int)traceStarts.size(); st++) {
        S x = traceStarts[st]; int fr = 0;
        for (int t : p) { x = applyTok(x, t); fr = NF[fr][t]; }
        if (!cur->exact.count(fullKey(x, fr))) continue;
        printf("TRACE start %d exact %.3f\n", st, exactScore(p));
        x = traceStarts[st];
        printf("  0 %-4s floor %6.2f  moves %6.2f  endings %6.2f\n", "-", 0.0, hq(x) * Q, hm(x) * Q);
        for (int i = 0; i < (int)p.size(); i++) {
          x = applyTok(x, p[i]);
          double f = prefixFloor(p.data(), i + 1);
          // of the next tokens, how many could still lead to an alg scoring <= this one
          int alive = 0, legal = 0;
          if (i + 1 < (int)p.size()) {
            vector<int> q(p.begin(), p.begin() + i + 1); q.push_back(0);
            for (int t = 0; t < NTOK; t++) {
              if (TOKFACE[t] == TOKFACE[p[i]]) continue;
              legal++; q.back() = t;
              S y = applyTok(x, t);
              if (prefixFloor(q.data(), i + 2) + hm(y) * Q - (i + 2 <= 3 ? U_ALLOW : 0) <= exactScore(p) + 1e-9) alive++;
            }
          }
          printf("  %d %-4s floor %6.2f  moves %6.2f  endings %6.2f  total %6.2f  next: %d of %d alive\n", i + 1, TOKNAME[p[i]].c_str(), f, hq(x) * Q, hm(x) * Q, f + hm(x) * Q, alive, legal);
        }
      }
      fflush(stdout);
    } else if (tok == "CASE") {
      string id; double seedBound; int n;
      cin >> id >> topN >> seedBound >> maxDepth >> n;
      vector<S> starts;
      for (int i = 0; i < n; i++) starts.push_back(fromCubie(readCubie(cin)));
      runCase(id, starts, seedBound);
    }
  }
  return 0;
}
