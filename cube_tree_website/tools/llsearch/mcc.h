// The finger simulation (MCC), copied from solver_function/solver.cpp (a
// bit-exact port of js/script.js algSpeed). One change: mccTest takes
// `avail`, how many tokens of `seq` exist, so a prefix can be simulated
// with the next token known (the U/D pair rule looks one token ahead).
#pragma once
#include <algorithm>
#include <cmath>
#include <limits>
#include <string>
#include <unordered_map>
#include <vector>
namespace mcc {
const double INF = std::numeric_limits<double>::infinity();
inline std::string upperCase(std::string s) { for (auto &c : s) if (c >= 'a' && c <= 'z') c = c - 'a' + 'A'; return s; }
struct MccConstants { double wristMult = 0.836, pushMult = 1.2, ringMult = 1.72, destabilize = 0.245, addRegrip = 0.25, dbl = 3.23, sesliceMult = 1.25, overWorkMult = 0.395, moveblock = 0.28, rotation = 4.8; };
// JavaScript's Math.round
inline double jsRound(double v) {
  double r = std::floor(v);
  return v - r >= 0.5 ? r + 1 : r;
}

// ---- MCC: the finger simulation

enum MccMove {
  MV_NONE, MV_R, MV_Rp, MV_R2, MV_U, MV_Up, MV_U2, MV_D, MV_Dp, MV_D2, MV_F, MV_Fp, MV_F2, MV_L, MV_Lp, MV_L2, MV_B, MV_Bp, MV_B2,
  MV_S, MV_Sp, MV_S2, MV_E, MV_Ep, MV_E2, MV_Mp, MV_M, MV_M2, MV_X, MV_Xp, MV_X2, MV_Y, MV_Yp, MV_Z, MV_Zp, MV_Y2, MV_Z2, MV_UNKNOWN
};

struct MccTok {
  int id = -1;  // the token (equal ids: equal strings)
  int up = MV_NONE; // the token in capitals
  char c0 = ' ';
  char u0 = ' ';
};

struct MccVocab {
  std::unordered_map<std::string, int> ids;
  std::vector<MccTok> toks;
  int idf = -1, idfp = -1;
  MccVocab() { idf = tok("f").id; idfp = tok("f'").id; }
  static int upOf(const std::string &u) {
    static const std::unordered_map<std::string, int> m = {
      {"R", MV_R}, {"R'", MV_Rp}, {"R2", MV_R2}, {"U", MV_U}, {"U'", MV_Up}, {"U2", MV_U2}, {"D", MV_D}, {"D'", MV_Dp}, {"D2", MV_D2},
      {"F", MV_F}, {"F'", MV_Fp}, {"F2", MV_F2}, {"L", MV_L}, {"L'", MV_Lp}, {"L2", MV_L2}, {"B", MV_B}, {"B'", MV_Bp}, {"B2", MV_B2},
      {"S", MV_S}, {"S'", MV_Sp}, {"S2", MV_S2}, {"E", MV_E}, {"E'", MV_Ep}, {"E2", MV_E2}, {"M'", MV_Mp}, {"M", MV_M}, {"M2", MV_M2},
      {"X", MV_X}, {"X'", MV_Xp}, {"X2", MV_X2}, {"Y", MV_Y}, {"Y'", MV_Yp}, {"Z", MV_Z}, {"Z'", MV_Zp}, {"Y2", MV_Y2}, {"Z2", MV_Z2}};
    auto it = m.find(u);
    return it == m.end() ? MV_UNKNOWN : it->second;
  }
  const MccTok &tok(const std::string &t) {
    auto it = ids.find(t);
    if (it != ids.end()) return toks[it->second];
    MccTok k;
    k.id = (int)toks.size();
    std::string u = upperCase(t);
    k.up = upOf(u);
    k.c0 = t.empty() ? ' ' : t[0];
    k.u0 = u.empty() ? ' ' : u[0];
    ids[t] = k.id;
    toks.push_back(k);
    return toks.back();
  }
};
MccVocab &mccVocab() { static MccVocab v; return v; }


struct MccStart { double l, r, speed; };
struct MccTest { int j; double speed; double l, r; double lmax, rmax; };

enum Fing { F_HOME, F_UFLICK, F_EIDO, F_TOP, F_M, F_U2GRIP, F_DFLICK, F_FFLICK, F_LEFTU, F_BOTTOM, F_RIGHTU, F_RDOWN, F_LEFTDB, F_RIGHTDB, F_SFLICK, F_EFLICK, F_E, F_MFLICK };
struct Finger { double t; int at; };

// One run of the simulation from a grip: how far it gets and how fast.
MccTest mccTest(const MccTok *seq, int n, int avail, double lGrip, double rGrip, double speed, const MccConstants &A) {
  const double wristMult = A.wristMult, pushMult = A.pushMult, ringMult = A.ringMult, destabilize = A.destabilize, dbl = A.dbl,
               sesliceMult = A.sesliceMult, overWorkMult = A.overWorkMult, moveblock = A.moveblock, rotation = A.rotation;
  Finger lThumb{-1, F_HOME}, lIndex{-1, F_HOME}, lMiddle{-1, F_HOME}, lRing{-1, F_HOME};
  Finger rThumb{-1, F_HOME}, rIndex{-1, F_HOME}, rMiddle{-1, F_HOME}, rRing{-1, F_HOME};
  double lOhCool = -1, rOhCool = -1;
  double lWrist = lGrip, rWrist = rGrip;
  int grip = 1, udgrip = -1;
  bool hasPrev = false, hasFirst = false;
  double prevSpeed = 0, firstMoveSpeed = 0;
  auto overwork = [&](const Finger &f, int prefer, double penalty) -> double {
    if (f.at != prefer && speed - f.t < penalty) return penalty - speed + f.t;
    return 0;
  };
  auto ow = [&](const Finger &f, int prefer) { return overwork(f, prefer, overWorkMult); };
  auto lmax = [&]() { return std::max(std::max(lThumb.t, lIndex.t), std::max(lMiddle.t, lRing.t)); };
  auto rmax = [&]() { return std::max(std::max(rThumb.t, rIndex.t), std::max(rMiddle.t, rRing.t)); };
  auto fail = [&](int j, double l, double r) { return MccTest{j, speed, l, r, lmax(), rmax()}; };
  const int idf = mccVocab().idf, idfp = mccVocab().idfp;
  for (int j = 0; j < n; j++) {
    const MccTok &move = seq[j];
    const int nm = move.up;
    const int prevUp = j == 0 ? MV_NONE : seq[j - 1].up;
    const char prev0 = j == 0 ? ' ' : seq[j - 1].u0;
    if (hasPrev) { firstMoveSpeed = speed; hasFirst = true; speed = prevSpeed; }
    if (j < avail - 1) {
      if ((move.c0 == 'U' && seq[j + 1].c0 == 'D') || (move.c0 == 'D' && seq[j + 1].c0 == 'U')) { prevSpeed = speed; hasPrev = true; }
    }
    switch (nm) {
      case MV_Rp:
        if (rWrist == 2) rWrist = 0;
        else if (rWrist > -1 && !(lWrist >= 1 && rWrist <= 0)) rWrist--;
        else return fail(j, lWrist, rWrist - 1);
        speed += wristMult;
        break;
      case MV_R:
        if (rWrist < 2 && !(lWrist <= -1 && rWrist >= 0)) rWrist++;
        else return fail(j, lWrist, rWrist + 1);
        speed += wristMult;
        break;
      case MV_R2:
        if (rWrist >= 1 && lWrist < 1) rWrist = -1;
        else if (lWrist > -1) rWrist += 2;
        else return fail(j, lWrist, rWrist > 0 ? rWrist - 2 : rWrist + 2);
        speed += dbl * wristMult;
        break;
      case MV_U:
        if (rWrist == 0 && (rThumb.t + overWorkMult <= speed || rThumb.at != F_TOP) && rIndex.at != F_M) {
          if (ow(rIndex, F_HOME) <= ow(rMiddle, F_HOME)) {
            speed += ow(rIndex, F_HOME);
            speed++;
            rIndex = {speed, F_UFLICK};
          } else {
            speed += ow(rMiddle, F_HOME);
            speed++;
            rIndex = {speed, F_UFLICK};
            rMiddle = {speed, F_UFLICK};
          }
        } else if (rWrist == 1 && lWrist == 0) {
          speed += ow(lIndex, F_UFLICK);
          if (prevUp == MV_Bp) speed += moveblock + pushMult;
          else speed += pushMult;
          lIndex = {speed, F_HOME};
        } else if (lWrist == 0 && prev0 != 'F' && prev0 != 'B') {
          if (lIndex.at == F_UFLICK) {
            speed += overwork(lIndex, F_EIDO, 0.75 * overWorkMult);
            speed = std::max(speed, lOhCool + 2.5);
          } else {
            speed += overwork(lIndex, F_EIDO, 1.25 * overWorkMult);
          }
          speed += 1.15 * pushMult;
          lIndex = {speed, F_UFLICK};
          lOhCool = speed;
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Up:
        if (lWrist == 0 && (lThumb.t + overWorkMult <= speed || lThumb.at != F_TOP) && lIndex.at != F_M) {
          if (ow(lIndex, F_HOME) <= ow(lMiddle, F_HOME)) {
            speed += ow(lIndex, F_HOME);
            speed++;
            lIndex = {speed, F_UFLICK};
          } else {
            speed += ow(lMiddle, F_HOME);
            speed++;
            lIndex = {speed, F_UFLICK};
            lMiddle = {speed, F_UFLICK};
          }
        } else if (lWrist == 1 && rWrist == 0) {
          speed += ow(rIndex, F_UFLICK);
          if (prevUp == MV_B) speed += moveblock + pushMult;
          else speed += pushMult;
          rIndex = {speed, F_HOME};
        } else if (rWrist == 0 && prev0 != 'F' && prev0 != 'B') {
          if (rIndex.at == F_UFLICK) {
            speed += overwork(rIndex, F_EIDO, 0.75 * overWorkMult);
            speed = std::max(speed, rOhCool + 2.5);
          } else {
            speed += overwork(rIndex, F_EIDO, 1.25 * overWorkMult);
          }
          speed += 1.15 * pushMult;
          rIndex = {speed, F_UFLICK};
          rOhCool = speed;
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_U2:
        if (rWrist == 0 && (lIndex.at == F_M || lWrist != 0 || (std::max(std::max(ow(rIndex, F_HOME), ow(rMiddle, F_HOME)), ow(rRing, F_U2GRIP)) <= std::max(std::max(ow(lIndex, F_HOME), ow(lMiddle, F_HOME)), ow(lRing, F_U2GRIP))))) {
          speed += ow(rIndex, F_HOME);
          speed += ow(rMiddle, F_HOME);
          speed += overwork(rRing, F_U2GRIP, moveblock * overWorkMult);
          speed += dbl;
          rIndex = {speed, F_UFLICK};
          rMiddle = {speed, F_UFLICK};
        } else if (lWrist == 0) {
          speed += ow(lIndex, F_HOME);
          speed += ow(lMiddle, F_HOME);
          speed += overwork(lRing, F_U2GRIP, moveblock * overWorkMult);
          speed += dbl;
          lIndex = {speed, F_UFLICK};
          lMiddle = {speed, F_UFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_D:
        if (lWrist == 0 && (rWrist != 0 || (std::max(ow(lRing, F_HOME), ow(lMiddle, F_HOME)) <= std::max(ow(rRing, F_DFLICK), ow(rMiddle, F_HOME))))) {
          speed += ow(lRing, F_HOME);
          speed += ow(lMiddle, F_HOME);
          if (prev0 == 'B') speed += moveblock * 0.5 + ringMult; else speed += ringMult;
          lRing = {speed, F_DFLICK};
        } else if (rWrist == 0 && prev0 != 'B') {
          speed += ow(rRing, F_DFLICK);
          speed += ow(rMiddle, F_HOME);
          speed += ringMult * pushMult;
          rRing = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Dp:
        if (rWrist == 0 && (lWrist != 0 || (std::max(ow(rRing, F_HOME), ow(rMiddle, F_HOME)) <= std::max(ow(lRing, F_DFLICK), ow(lMiddle, F_HOME))))) {
          speed += ow(rRing, F_HOME);
          speed += ow(rMiddle, F_HOME);
          if (prev0 == 'B') speed += moveblock * 0.5 + ringMult; else speed += ringMult;
          rRing = {speed, F_DFLICK};
        } else if (lWrist == 0 && prev0 != 'B') {
          speed += ow(lRing, F_DFLICK);
          speed += ow(lMiddle, F_HOME);
          speed += ringMult * pushMult;
          lRing = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_D2:
        if (rWrist == 0 && (lWrist != 0 || (std::max(ow(rMiddle, F_HOME), ow(rRing, F_HOME)) <= std::max(ow(lMiddle, F_HOME), ow(lRing, F_HOME))))) {
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_HOME);
          if (prev0 == 'B') speed += moveblock * 0.5 + dbl * ringMult; else speed += dbl * ringMult;
          rRing = {speed, F_DFLICK};
        } else if (lWrist == 0) {
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_HOME);
          if (prev0 == 'B') speed += moveblock * 0.5 + dbl * ringMult; else speed += dbl * ringMult;
          lRing = {speed, F_DFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_F:
        if (rWrist == -1) {
          speed += ow(rIndex, F_HOME);
          speed += 1;
          rIndex = {speed, F_UFLICK};
        } else if (lWrist == 1 && move.id != idf) {
          speed += ow(lRing, F_HOME);
          if (prev0 == 'D') speed += moveblock * 0.5 + ringMult; else speed += 1;
          lRing = {speed, F_DFLICK};
        } else if (rWrist == 1 && prev0 != 'D' && move.id != idf) {
          speed += ow(rRing, F_DFLICK);
          speed += ringMult * pushMult;
          rRing = {speed, F_HOME};
        } else if (lWrist == -1 && rWrist == 0 && ow(rIndex, F_UFLICK) == 0) {
          speed += 1;
          rIndex = {speed, F_FFLICK};
        } else if (lWrist == -1 && ow(lIndex, F_UFLICK) == 0 && prev0 != 'U') {
          speed += pushMult;
          lIndex = {speed, F_HOME};
        } else if (lWrist == -1 && grip == -1) {
          speed += overwork(lThumb, F_TOP, 0.9 * overWorkMult);
          speed += ow(lIndex, F_TOP);
          if (prev0 == 'D') speed += 1.8; else speed += 1;
          lWrist++;
          lThumb = {speed, F_LEFTU};
          lIndex = {speed, F_TOP};
        } else if (lWrist == 0 && grip == -1) {
          speed += ow(lThumb, F_BOTTOM);
          speed += ow(lIndex, F_TOP);
          if (prev0 == 'D') speed += 2.05; else speed += 1.25;
          lThumb = {speed, F_TOP};
          lIndex = {speed, F_TOP};
        } else if (rWrist == 0 && lWrist == 0 && move.id == idf) {
          speed += ow(rIndex, F_UFLICK);
          speed += ow(rMiddle, F_HOME);
          speed += 1;
          rIndex = {speed, F_FFLICK};
        } else if (j == 0 && rWrist == 0 && lWrist == 0) {
          speed += ow(rThumb, F_TOP);
          speed += 1;
          rThumb = {speed, F_RDOWN};
          rMiddle = {speed, F_UFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Fp:
        if (lWrist == -1) {
          speed += ow(lIndex, F_HOME);
          speed += 1;
          lIndex = {speed, F_UFLICK};
        } else if (rWrist == 1 && move.id != idf) {
          speed += ow(rRing, F_HOME);
          if (prev0 == 'D') speed += moveblock * 0.5 + ringMult; else speed += 1;
          rRing = {speed, F_DFLICK};
        } else if (lWrist == 1 && prev0 != 'D' && move.id != idf) {
          speed += ow(lRing, F_DFLICK);
          speed += ringMult * pushMult;
          lRing = {speed, F_HOME};
        } else if (rWrist == -1 && lWrist == 0 && ow(lIndex, F_UFLICK) == 0) {
          speed += 1;
          lIndex = {speed, F_FFLICK};
        } else if (rWrist == -1 && ow(rIndex, F_UFLICK) == 0 && prev0 != 'U') {
          speed += pushMult;
          rIndex = {speed, F_HOME};
        } else if (rWrist == -1 && grip == 1) {
          speed += overwork(rThumb, F_TOP, 0.9 * overWorkMult);
          speed += ow(rIndex, F_TOP);
          if (prev0 == 'D') speed += 1.8; else speed += 1;
          rWrist++;
          rThumb = {speed, F_RIGHTU};
          rIndex = {speed, F_TOP};
        } else if (rWrist == 0 && grip == 1) {
          speed += ow(rThumb, F_BOTTOM);
          speed += ow(rIndex, F_TOP);
          if (prev0 == 'D') speed += 2.05; else speed += 1.25;
          rThumb = {speed, F_TOP};
          rIndex = {speed, F_TOP};
        } else if (lWrist == 0 && rWrist == 0 && move.id == idfp) {
          speed += ow(lIndex, F_UFLICK);
          speed += ow(lMiddle, F_HOME);
          speed += 1;
          lIndex = {speed, F_FFLICK};
        } else if (j == 0 && rWrist == 0 && lWrist == 0) {
          speed += ow(lThumb, F_TOP);
          speed += 1;
          lThumb = {speed, F_RDOWN};
          lMiddle = {speed, F_UFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_F2:
        if (rWrist == -1 && (lWrist != -1 || (std::max(std::max(ow(rIndex, F_HOME), ow(rMiddle, F_HOME)), ow(rRing, F_U2GRIP)) <= std::max(std::max(ow(lIndex, F_HOME), ow(lMiddle, F_HOME)), ow(lRing, F_U2GRIP))))) {
          speed += ow(rIndex, F_HOME);
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_U2GRIP);
          speed += dbl;
          rIndex = {speed, F_UFLICK};
          rMiddle = {speed, F_UFLICK};
        } else if (lWrist == -1) {
          speed += ow(lIndex, F_HOME);
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_U2GRIP);
          speed += dbl;
          lIndex = {speed, F_UFLICK};
          lMiddle = {speed, F_UFLICK};
        } else if (rWrist == 1 && (lWrist != 1 || (std::max(ow(rMiddle, F_HOME), ow(rRing, F_HOME)) <= std::max(ow(lMiddle, F_HOME), ow(lRing, F_HOME))))) {
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_HOME);
          if (prev0 == 'D') speed += dbl * ringMult + moveblock * 0.5; else speed += dbl * ringMult;
          rRing = {speed, F_DFLICK};
        } else if (lWrist == 1) {
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_HOME);
          if (prev0 == 'D') speed += dbl * ringMult + moveblock * 0.5; else speed += dbl * ringMult;
          lRing = {speed, F_DFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_L:
        if (lWrist == 2) lWrist = 0;
        else if (lWrist > -1 && !(rWrist >= 1 && lWrist <= 0)) lWrist--;
        else return fail(j, lWrist - 1, rWrist);
        speed += wristMult;
        break;
      case MV_Lp:
        if (lWrist < 2 && !(rWrist <= -1 && lWrist >= 0)) lWrist++;
        else return fail(j, lWrist + 1, rWrist);
        speed += wristMult;
        break;
      case MV_L2:
        if (lWrist >= 1 && rWrist < 1) lWrist = -1;
        else if (rWrist > -1) lWrist += 2;
        else return fail(j, lWrist > 0 ? lWrist - 2 : lWrist + 2, rWrist);
        speed += dbl * wristMult;
        break;
      case MV_B:
        if (rWrist == 1) {
          speed += ow(rIndex, F_HOME);
          speed++;
          rIndex = {speed, F_UFLICK};
        } else if (lWrist == -1) {
          speed += ow(lRing, F_HOME);
          speed += ow(lMiddle, F_HOME);
          if (prev0 == 'U') speed += moveblock * 0.5 + ringMult; else speed += ringMult;
          lRing = {speed, F_DFLICK};
        } else if (lWrist == 1 && prev0 != 'U' && prev0 != 'D') {
          if (lIndex.at == F_UFLICK) {
            speed += overwork(lIndex, F_EIDO, 0.75 * overWorkMult);
            speed = std::max(speed, lOhCool + 2.5);
          } else {
            speed += overwork(lIndex, F_EIDO, 1.25 * overWorkMult);
          }
          speed += 1.15 * pushMult;
          lIndex = {speed, F_UFLICK};
          lOhCool = speed;
        } else if (lWrist == 0 && (rWrist == 1 || rWrist == -1)) {
          speed += overwork(lIndex, F_TOP, 0.9 * overWorkMult);
          if (prev0 == 'U') speed += 1.45; else speed += 1;
          lIndex = {speed, F_LEFTDB};
        } else if (rWrist == -1 && prev0 != 'U') {
          speed += ow(rRing, F_DFLICK);
          speed += ow(rMiddle, F_HOME);
          speed += ringMult * pushMult;
          rRing = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Bp:
        if (lWrist == 1) {
          speed += ow(lIndex, F_HOME);
          speed++;
          lIndex = {speed, F_UFLICK};
        } else if (rWrist == -1) {
          speed += ow(rRing, F_HOME);
          speed += ow(rMiddle, F_HOME);
          if (prev0 == 'U') speed += moveblock * 0.5 + ringMult; else speed += ringMult;
          rRing = {speed, F_DFLICK};
        } else if (rWrist == 1 && prev0 != 'U' && prev0 != 'D') {
          if (rIndex.at == F_UFLICK) {
            speed += overwork(rIndex, F_EIDO, 0.75 * overWorkMult);
            speed = std::max(speed, rOhCool + 2.5);
          } else {
            speed += overwork(rIndex, F_EIDO, 1.25 * overWorkMult);
          }
          speed += 1.15 * pushMult;
          rIndex = {speed, F_UFLICK};
          rOhCool = speed;
        } else if (rWrist == 0 && (lWrist == 1 || lWrist == -1)) {
          speed += overwork(rIndex, F_TOP, 0.9 * overWorkMult);
          if (prev0 == 'U') speed += 1.45; else speed += 1;
          rIndex = {speed, F_RIGHTDB};
        } else if (lWrist == -1 && prev0 != 'U') {
          speed += ow(lRing, F_DFLICK);
          speed += ow(lMiddle, F_HOME);
          speed += ringMult * pushMult;
          lRing = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_B2:
        if (rWrist == 1 && (lWrist != 1 || (std::max(std::max(ow(rIndex, F_HOME), ow(rMiddle, F_HOME)), ow(rRing, F_U2GRIP)) <= std::max(std::max(ow(lIndex, F_HOME), ow(lMiddle, F_HOME)), ow(lRing, F_U2GRIP))))) {
          speed += ow(rIndex, F_HOME);
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_U2GRIP);
          speed += dbl;
          rIndex = {speed, F_UFLICK};
          rMiddle = {speed, F_UFLICK};
        } else if (lWrist == 1) {
          speed += ow(lIndex, F_HOME);
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_U2GRIP);
          speed += dbl;
          lIndex = {speed, F_UFLICK};
          lMiddle = {speed, F_UFLICK};
        } else if (lWrist == -1 && (rWrist != -1 || (std::max(ow(rMiddle, F_HOME), ow(rRing, F_HOME)) > std::max(ow(lMiddle, F_HOME), ow(lRing, F_HOME))))) {
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_HOME);
          if (prev0 == 'U') speed += moveblock * 0.5 + dbl * ringMult; else speed += dbl * ringMult;
          lRing = {speed, F_DFLICK};
        } else if (rWrist == -1) {
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_HOME);
          if (prev0 == 'U') speed += moveblock * 0.5 + dbl * ringMult; else speed += dbl * ringMult;
          rRing = {speed, F_DFLICK};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_S:
        if (rWrist == 0 && (lWrist != 0 || overwork(rIndex, F_TOP, 1.25 * overWorkMult) <= (moveblock * 0.5 + pushMult - 1) * sesliceMult)) {
          speed += overwork(rIndex, F_TOP, 1.25 * overWorkMult);
          speed += sesliceMult;
          rIndex = {speed, F_SFLICK};
        } else if (lWrist == 0 && rWrist == -1) {
          speed += overwork(rIndex, F_HOME, 1.25 * overWorkMult);
          speed += overwork(rThumb, F_TOP, 1.25 * overWorkMult);
          speed += overwork(rMiddle, F_HOME, 1.25 * overWorkMult);
          speed += sesliceMult;
          rThumb = {speed, F_TOP};
          rMiddle = {speed, F_EFLICK};
        } else if (lWrist == 0 && (rWrist == 0 || (rWrist == 1 && (prevUp == MV_R || prevUp == MV_L)))) {
          speed += overwork(lIndex, F_UFLICK, 1.25 * overWorkMult);
          if (prev0 == 'U') speed += moveblock * 0.5 + pushMult * sesliceMult; else speed += pushMult * sesliceMult;
          lIndex = {speed, F_TOP};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Sp:
        if (lWrist == 0 && (rWrist != 0 || overwork(lIndex, F_TOP, 1.25 * overWorkMult) <= (moveblock * 0.5 + pushMult - 1) * sesliceMult)) {
          speed += overwork(lIndex, F_TOP, 1.25 * overWorkMult);
          speed += sesliceMult;
          lIndex = {speed, F_SFLICK};
        } else if (rWrist == 0 && lWrist == -1) {
          speed += overwork(lIndex, F_HOME, 1.25 * overWorkMult);
          speed += overwork(lThumb, F_BOTTOM, 1.25 * overWorkMult);
          speed += overwork(lMiddle, F_HOME, 1.25 * overWorkMult);
          speed += sesliceMult;
          lThumb = {speed, F_TOP};
          lMiddle = {speed, F_EFLICK};
        } else if (rWrist == 0 && (lWrist == 0 || (lWrist == 1 && (prevUp == MV_R || prevUp == MV_L)))) {
          speed += overwork(rIndex, F_UFLICK, 1.25 * overWorkMult);
          if (prev0 == 'U') speed += moveblock * 0.5 + pushMult * sesliceMult; else speed += pushMult * sesliceMult;
          rIndex = {speed, F_TOP};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_S2:
        if ((rWrist == -1 || rWrist == 1) && lWrist == 0) {
          speed += ow(rThumb, F_HOME);
          speed += ow(rIndex, F_HOME);
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_U2GRIP);
          speed += sesliceMult * dbl;
          rMiddle = {speed, F_E};
          rIndex = {speed, F_E};
        } else if ((lWrist == -1 || lWrist == 1) && rWrist == 0) {
          speed += ow(lThumb, F_HOME);
          speed += ow(lIndex, F_HOME);
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_U2GRIP);
          speed += sesliceMult * dbl;
          rMiddle = {speed, F_E};
          rIndex = {speed, F_E};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_E:
        if ((rWrist == 1 || rWrist == -1) && lWrist == 0) {
          speed += ow(lIndex, F_HOME);
          speed += sesliceMult;
          lIndex = {speed, F_E};
        } else if ((lWrist == 1 || lWrist == -1) && rWrist == 0 && prev0 != 'B') {
          speed += ow(rIndex, F_E);
          speed += sesliceMult * pushMult;
          rIndex = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Ep:
        if ((lWrist == 1 || lWrist == -1) && rWrist == 0) {
          speed += ow(rIndex, F_HOME);
          speed += sesliceMult;
          rIndex = {speed, F_E};
        } else if ((rWrist == 1 || rWrist == -1) && lWrist == 0 && prev0 != 'B') {
          speed += ow(lIndex, F_E);
          speed += sesliceMult * pushMult;
          lIndex = {speed, F_HOME};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_E2:
        if ((lWrist == 1 || lWrist == -1) && rWrist == 0) {
          speed += ow(rIndex, F_HOME);
          speed += ow(rMiddle, F_HOME);
          speed += ow(rRing, F_U2GRIP);
          speed += sesliceMult * dbl;
          rIndex = {speed, F_E};
          rMiddle = {speed, F_E};
        } else if ((rWrist == 1 || rWrist == -1) && lWrist == 0) {
          speed += ow(lIndex, F_HOME);
          speed += ow(lMiddle, F_HOME);
          speed += ow(lRing, F_U2GRIP);
          speed += sesliceMult * dbl;
          lIndex = {speed, F_E};
          lMiddle = {speed, F_E};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_Mp:
        if (lWrist == 0) {
          speed += ow(lThumb, F_HOME);
          speed += ow(lIndex, F_M);
          speed += ow(lMiddle, F_M);
          speed += ow(lRing, F_M);
          if (prev0 == 'B') speed += 1.8; else speed += 1;
          lThumb = {speed, F_HOME};
          lIndex = {speed, F_M};
          lMiddle = {speed, F_MFLICK};
          lRing = {speed, F_M};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_M:
        if (lWrist == 0 && prev0 != 'B') {
          speed += ow(lThumb, F_HOME);
          speed += ow(lIndex, F_M);
          speed += overwork(lMiddle, F_MFLICK, 1.25 * overWorkMult);
          speed += ow(lRing, F_M);
          speed += pushMult;
          lThumb = {speed, F_HOME};
          lIndex = {speed, F_M};
          lMiddle = {speed, F_M};
          lRing = {speed, F_M};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_M2:
        if (lWrist == 0) {
          speed += ow(lThumb, F_HOME);
          speed += ow(lIndex, F_M);
          speed += ow(lMiddle, F_M);
          speed += ow(lRing, F_M);
          if (prev0 == 'B') speed += moveblock + dbl; else speed += dbl;
          lThumb = {speed, F_HOME};
          lIndex = {speed, F_M};
          lMiddle = {speed, F_MFLICK};
          lRing = {speed, F_M};
        } else return fail(j, lWrist, rWrist);
        break;
      case MV_X:
        speed += rotation;
        lWrist += 1;
        rWrist += 1;
        if (lWrist > 1 || rWrist > 1) return fail(j + 1, lWrist, rWrist);
        break;
      case MV_Xp:
        speed += rotation;
        lWrist -= 1;
        rWrist -= 1;
        if (lWrist < -1 || rWrist < -1) return fail(j + 1, lWrist, rWrist);
        break;
      case MV_X2:
        if (lWrist >= 1 && rWrist >= 1) {
          speed += rotation * dbl;
          lWrist -= 2;
          rWrist -= 2;
        } else if (lWrist <= -1 && rWrist <= -1) {
          speed += rotation * dbl;
          lWrist += 2;
          rWrist += 2;
        } else if (lWrist + rWrist > 0) return fail(j, lWrist - 2, rWrist - 2);
        else return fail(j, lWrist + 2, rWrist + 2);
        break;
      case MV_Y: case MV_Yp: case MV_Z: case MV_Zp:
        speed += rotation;
        return fail(j + 1, 0, 0);
      case MV_Y2: case MV_Z2:
        speed += rotation * dbl;
        return fail(j + 1, 0, 0);
      default:
        // an unknown move: the simulation gives up
        return MccTest{-2, speed, lWrist, rWrist, 0, 0};
    }
    if (hasFirst) {
      speed = std::max(firstMoveSpeed, speed) + 0.5;
      hasPrev = false;
      hasFirst = false;
    }
    if ((move.c0 == 'R' || move.c0 == 'l') && grip == -1) { grip = 1; speed += 0.65; }
    else if ((move.c0 == 'r' || move.c0 == 'L') && grip == 1) { grip = -1; speed += 0.65; }
    if (move.c0 == 'd' && udgrip == -1) { udgrip = 1; speed += 2.25; }
    else if ((move.c0 == 'U' || move.c0 == 'u') && udgrip == 1) { udgrip = -1; speed += 2.25; }
    if (j >= 2) {
      const MccTok &two = seq[j - 2];
      const int prevMoveUp = seq[j - 1].up;
      if ((nm == MV_R && move.id == two.id && prevMoveUp == MV_Up) || (nm == MV_Rp && move.id == two.id && prevMoveUp == MV_U)) speed -= 0.5;
      else if ((nm == MV_R && move.id == two.id && prevMoveUp == MV_Dp && rWrist == 1) || (nm == MV_Rp && move.id == two.id && prevMoveUp == MV_D)) speed -= 0.3;
    }
    if (nm == MV_U && (lWrist == -1 || rWrist == -1)) speed += destabilize;
    if (nm == MV_B && (lWrist == 0 || rWrist == 0)) speed += destabilize;
    if (nm == MV_D && (lWrist == 1 || rWrist == 1)) speed += destabilize;
    if (nm == MV_S && (lWrist == 1 || rWrist == 1 || lWrist == -1 || rWrist == -1)) speed += destabilize;
    if (nm == MV_E && (lWrist == 0 || rWrist == 0)) speed += destabilize;
  }
  return MccTest{-1, speed, lGrip, rGrip, 0, 0};
}

// Where a sequence's simulation can resume: the start of its last round
// (rounds never look behind their own start), its grips and speeds.
} // namespace mcc
