/* A small software renderer for the previews: triangles, one sun with shadows, text textures. gcc -O3 -shared -fPIC */
#include <math.h>
#include <stdlib.h>
#include <string.h>
typedef struct { int w, h; const unsigned char *p; } Tex;
#define SM 1400
static float sh[SM * SM];
static const float L[3] = {.52f, .74f, -.43f};
static void lspace(const float *p, float *o) { /* the sun's own axes */
  static const float U[3] = {.637f, 0, .771f}, W[3] = {-.570f, .675f, .471f};
  o[0] = (p[0] * U[0] + p[1] * U[1] + p[2] * U[2]) * 11.f + SM / 2 - 60; o[1] = (p[0] * W[0] + p[1] * W[1] + p[2] * W[2]) * 11.f + SM / 2 - 60; o[2] = p[0] * L[0] + p[1] * L[1] + p[2] * L[2];
}
static float edge(float ax, float ay, float bx, float by, float cx, float cy) { return (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); }
void render(int Wd, int Hd, const float *cam, const float *R, float fov, int n, const float *P, const float *N, const float *UV, const int *tex, const float *C, const int *id, const Tex *T, float *out, int *ids) {
  float *zb = malloc(sizeof(float) * Wd * Hd); float f = 1.f / tanf(fov * 3.14159265f / 360.f) * Hd / 2;
  for (int y = 0; y < Hd; y++) for (int x = 0; x < Wd; x++) { float dy = -(y - Hd / 2.f) / f, u = R[4] * dy - R[5]; u = u < 0 ? 0 : u > .6f ? 1 : u / .6f; float *o = out + 3 * (y * Wd + x); o[0] = .74f - .50f * u; o[1] = .87f - .30f * u; o[2] = .93f - .12f * u; zb[y * Wd + x] = 1e9f; ids[y * Wd + x] = 0; }
  for (int i = 0; i < SM * SM; i++) sh[i] = -1e9f;
  for (int i = 0; i < n; i++) if (C[5 * i + 3] > .6f && C[5 * i + 4] < .5f) { float a[3], b[3], c[3]; lspace(P + 9 * i, a); lspace(P + 9 * i + 3, b); lspace(P + 9 * i + 6, c); float A = edge(a[0], a[1], b[0], b[1], c[0], c[1]); if (fabsf(A) < 1e-6f) continue;
    int x0 = fmaxf(0, floorf(fminf(a[0], fminf(b[0], c[0])))), x1 = fminf(SM - 1, ceilf(fmaxf(a[0], fmaxf(b[0], c[0])))), y0 = fmaxf(0, floorf(fminf(a[1], fminf(b[1], c[1])))), y1 = fminf(SM - 1, ceilf(fmaxf(a[1], fmaxf(b[1], c[1]))));
    for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float u = edge(b[0], b[1], c[0], c[1], x, y) / A, v = edge(c[0], c[1], a[0], a[1], x, y) / A, w = 1 - u - v; if (u < 0 || v < 0 || w < 0) continue; float z = u * a[2] + v * b[2] + w * c[2]; if (z > sh[y * SM + x]) sh[y * SM + x] = z; } }
  for (int pass = 0; pass < 2; pass++) for (int i = 0; i < n; i++) { float al = C[5 * i + 3]; if ((al > .97f) == (pass == 1)) continue;
    float v[4][8]; int m = 0; float c0[3][8]; /* camera space, clipped at the near plane */
    for (int k = 0; k < 3; k++) { const float *p = P + 9 * i + 3 * k; float d[3] = {p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]}; c0[k][0] = R[0] * d[0] + R[3] * d[1] + R[6] * d[2]; c0[k][1] = R[1] * d[0] + R[4] * d[1] + R[7] * d[2]; c0[k][2] = -(R[2] * d[0] + R[5] * d[1] + R[8] * d[2]); c0[k][3] = UV[6 * i + 2 * k]; c0[k][4] = UV[6 * i + 2 * k + 1]; c0[k][5] = p[0]; c0[k][6] = p[1]; c0[k][7] = p[2]; }
    for (int k = 0; k < 3; k++) { float *a = c0[k], *b = c0[(k + 1) % 3]; if (a[2] > .2f) memcpy(v[m++], a, 32); if ((a[2] > .2f) != (b[2] > .2f)) { float q = (.2f - a[2]) / (b[2] - a[2]); for (int j = 0; j < 8; j++) v[m][j] = a[j] + (b[j] - a[j]) * q; m++; } }
    for (int t = 1; t + 1 < m; t++) { float *a = v[0], *b = v[t], *c = v[t + 1]; float s[3][2]; float *q[3] = {a, b, c}; for (int k = 0; k < 3; k++) { s[k][0] = Wd / 2.f + q[k][0] / q[k][2] * f; s[k][1] = Hd / 2.f - q[k][1] / q[k][2] * f; }
      float A = edge(s[0][0], s[0][1], s[1][0], s[1][1], s[2][0], s[2][1]); if (fabsf(A) < 1e-4f) continue;
      int x0 = fmaxf(0, floorf(fminf(s[0][0], fminf(s[1][0], s[2][0])))), x1 = fminf(Wd - 1, ceilf(fmaxf(s[0][0], fmaxf(s[1][0], s[2][0])))), y0 = fmaxf(0, floorf(fminf(s[0][1], fminf(s[1][1], s[2][1])))), y1 = fminf(Hd - 1, ceilf(fmaxf(s[0][1], fmaxf(s[1][1], s[2][1]))));
      const float *nn = N + 3 * i; float ndl = nn[0] * L[0] + nn[1] * L[1] + nn[2] * L[2];
      for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) { float px = x + .5f, py = y + .5f, u = edge(s[1][0], s[1][1], s[2][0], s[2][1], px, py) / A, w = edge(s[2][0], s[2][1], s[0][0], s[0][1], px, py) / A, z3 = 1 - u - w; if (u < 0 || w < 0 || z3 < 0) continue;
        float iz = u / a[2] + w / b[2] + z3 / c[2], z = 1 / iz; int o = y * Wd + x; if (z >= zb[o]) continue; float g[8]; for (int j = 3; j < 8; j++) g[j] = (u * a[j] / a[2] + w * b[j] / b[2] + z3 * c[j] / c[2]) * z;
        float col[3] = {C[5 * i], C[5 * i + 1], C[5 * i + 2]}; float e = C[5 * i + 4], aa = al;
        if (tex[i] >= 0) { const Tex *T0 = T + tex[i]; int tx = g[3] * T0->w, ty = g[4] * T0->h; if (tx < 0) tx = 0; if (ty < 0) ty = 0; if (tx >= T0->w) tx = T0->w - 1; if (ty >= T0->h) ty = T0->h - 1; const unsigned char *r = T0->p + 4 * (ty * T0->w + tx); float q = r[3] / 255.f; for (int j = 0; j < 3; j++) col[j] = col[j] * (1 - q) + r[j] / 255.f * q; }
        else if (tex[i] == -2) { float sx = fabsf(fmodf(fabsf(g[5]) + .5f, 1.f) - .5f), sz = fabsf(fmodf(fabsf(g[7]) + .5f, 1.f) - .5f); if (z < 40 && sx < .28f && sz < .28f) for (int j = 0; j < 3; j++) col[j] *= 1.13f; }
        float lit = ndl > 0 ? ndl : 0; if (lit > 0 && e < .5f) { float q[3], wp[3] = {g[5] + nn[0] * .08f, g[6] + nn[1] * .08f, g[7] + nn[2] * .08f}; lspace(wp, q); int sx = q[0], sy = q[1], hit = 0; for (int a1 = -1; a1 <= 1; a1++) for (int b1 = -1; b1 <= 1; b1++) { int X = sx + a1, Y = sy + b1; if (X >= 0 && Y >= 0 && X < SM && Y < SM && sh[Y * SM + X] > q[2] + .25f) hit++; } lit *= 1 - hit / 9.f; }
        float k = e > .5f ? 1.25f : .66f + .08f * nn[1] + .50f * lit, fog = z > 45 ? fminf(.35f, (z - 45) / 220) : 0; float *O = out + 3 * o; static const float F[3] = {.72f, .85f, .92f}; for (int j = 0; j < 3; j++) { float x1c = col[j] * k; if (x1c > 1) x1c = 1; x1c = x1c * (1 - fog) + F[j] * fog; O[j] = O[j] * (1 - aa) + x1c * aa; }
        if (pass == 0 || al > .5f) { zb[o] = z; ids[o] = id[i]; } } } }
  free(zb);
}
