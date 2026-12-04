import { INKS } from "./inks";
import { VERTEX_BYTES, type Mesh } from "./kit";
import type { Mat4, Vec3 } from "./math";

/*
 * Draws a scene with WebGL 2: every solid takes its colour from an ink, is lit
 * by one sun and by the sky, and throws a shadow on the others and on the page
 * under the scene. The whole scene is one buffer drawn in one call: each
 * vertex names its part, and the part's placement is read from a small table
 * rewritten every frame. A frame is the scene seen from the sun, seen from
 * straight above, seen from the camera, then the patch of page that catches
 * the shadow. The canvas stays transparent, so the page shows through around
 * it. Where the cameras stand is the business of whoever plays the scene
 * (play.ts).
 *
 * Two kinds of shadow, as outdoors. The sun's is sharp at the foot of what
 * throws it and softens with the distance to it. The sky's is the dimness in
 * a corner and around the foot of anything standing: less of the sky is seen
 * from there. It is read from the picture taken from straight above, which
 * knows the top of things and not the room under them: whatever has something
 * over it is dimmed as if that sat right on it. True enough of what stands on
 * a tile; a scene with no ground of its own goes without (`Shot.above`).
 *
 * Both refinements are the fine picture, which asks the graphics card for
 * about twice the plain one. Whoever shows the scene chooses (`fine`), and is
 * told what a frame costs the card where the browser lets it be known
 * (`cost`).
 */

const SHADOW_SIZE = 1024;
/** The side of the picture taken from straight above: what is read from it is soft, and wants no more. */
const OVER_SIZE = 128;
/** How far past the tile its shadow on the page is let to reach, in scene units. */
const SHADOW_REACH = 2.2;
/** How much a shadow softens, in scene units of blur for each unit between what throws it and what catches it. */
const SUN_BLUR = 0.035;
/** The widest a shadow's edge is blurred, in texels of the sun's picture: on the scene, and on the page under it. */
const SOFTEST = 4.5;
const SOFTEST_BELOW = 6;
/** The least it is blurred on the page: sharper, the slits between the blocks of a scene that stands on it would show as streaks of light. */
const SHARPEST_BELOW = 3;
/** How far around a point the sky is looked for, in scene units, and how much of its light is lost where none is seen. */
const SKY_REACH = 0.5;
const SKY_DIM = 0.5;
/**
 * The least width of scene the picture from above is spread over: its texels
 * are then coarse enough for the few looks taken around a point to cover the
 * whole disc between them. Finer, they would leave gaps, and the dimness
 * would come in stripes.
 */
export const OVER_SPAN = (OVER_SIZE * SKY_REACH) / 4.5;
/**
 * How many frames are timed on the graphics card, and one in how many: spread
 * out, they outlast a scene's entrance, whose first frames have little to
 * draw, and the making ready of the shaders, which the very first pay for.
 */
const TIMED = 12;
const SPACED = 6;

/** `count` points spread evenly over a disc one unit wide, as a constant of the shader. */
function disc(name: string, count: number): string {
  const turn = Math.PI * (3 - Math.sqrt(5));
  const points = Array.from({ length: count }, (_, index) => {
    const radius = Math.sqrt((index + 0.5) / count);
    return `vec2(${(radius * Math.cos(index * turn)).toFixed(4)}, ${(radius * Math.sin(index * turn)).toFixed(4)})`;
  });
  return `const vec2 ${name}[${count}] = vec2[](${points.join(", ")});`;
}

/** A part's placement, read from its row of the table. */
const PLACEMENT = `
uniform highp sampler2D uNodes;
mat4 placement(uint node) {
  int row = int(node);
  return mat4(texelFetch(uNodes, ivec2(0, row), 0), texelFetch(uNodes, ivec2(1, row), 0), texelFetch(uNodes, ivec2(2, row), 0), texelFetch(uNodes, ivec2(3, row), 0));
}`;

const VERTEX = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec4 aNormal;
layout(location = 2) in uvec2 aInk;
layout(location = 3) in uint aNode;
${PLACEMENT}
uniform mat4 uView;
uniform mat4 uLight;
out vec3 vNormal;
out vec3 vWorld;
out vec4 vLight;
flat out vec2 vInk;
void main() {
  mat4 model = placement(aNode);
  vec4 world = model * vec4(aPosition, 1.0);
  vNormal = mat3(model) * aNormal.xyz;
  vWorld = world.xyz;
  // Looked up a little off the surface, so a face never shades itself. A part scaled to nothing has no normal to speak of.
  float size = length(vNormal);
  vLight = uLight * vec4(world.xyz + (size > 0.0 ? vNormal / size : vec3(0.0)) * 0.06, 1.0);
  vInk = vec2(float(aInk.x), aNormal.w);
  gl_Position = uView * world;
}`;

const INSIDE = "at.x < 0.0 || at.x > 1.0 || at.y < 0.0 || at.y > 1.0 || at.z > 1.0";

/* How much of the sun reaches a point: a few looks around it soften the edge, each already a blend of four texels. */
const shade = (taps: string) => `
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow uShadow;
in vec3 vWorld;
in vec4 vLight;
float sunlit(float spread) {
  vec3 at = vLight.xyz / vLight.w * 0.5 + 0.5;
  if (${INSIDE}) return 1.0;
  float reach = spread / ${SHADOW_SIZE}.0;
  float depth = at.z - 0.0006;
  ${taps}
}`;

const FOUR = `return 0.25 * (
    texture(uShadow, vec3(at.xy + vec2(-0.5, -0.5) * reach, depth)) + texture(uShadow, vec3(at.xy + vec2(0.5, -0.5) * reach, depth)) +
    texture(uShadow, vec3(at.xy + vec2(-0.5, 0.5) * reach, depth)) + texture(uShadow, vec3(at.xy + vec2(0.5, 0.5) * reach, depth)));`;
const NINE = `float sum = 0.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) sum += texture(uShadow, vec3(at.xy + vec2(x, y) * reach, depth));
  return sum / 9.0;`;

/*
 * The same, finely. What stands between the point and the sun is looked for
 * first, and how far in front of it: the further, the wider the edge of the
 * shadow is blurred, from `least` texels up to `spread`. Most points find
 * nothing in the way, or nothing but, and are done there.
 */
const FINE = `
precision highp float;
precision highp sampler2DShadow;
uniform sampler2DShadow uShadow;
uniform highp sampler2D uDepths;
uniform float uSpread;
in vec3 vWorld;
in vec4 vLight;
${disc("DISC", 16)}
float sunlit(float least, float spread) {
  vec3 at = vLight.xyz / vLight.w * 0.5 + 0.5;
  if (${INSIDE}) return 1.0;
  float texel = 1.0 / ${SHADOW_SIZE}.0;
  float depth = at.z - 0.0006;
  float before = 0.0;
  float found = 0.0;
  for (int index = 0; index < 16; index++) {
    float there = texture(uDepths, at.xy + DISC[index] * spread * texel).r;
    if (there < depth) { before += there; found += 1.0; }
  }
  if (found == 0.0) return 1.0;
  if (found == 16.0) return 0.0;
  float reach = clamp((depth - before / found) * uSpread, least, spread) * texel;
  float sum = 0.0;
  for (int index = 0; index < 16; index++) sum += texture(uShadow, vec3(at.xy + DISC[index] * reach, depth));
  return sum / 16.0;
}`;

/*
 * How much of the sky a point sees: the share of a disc straight above it
 * that nothing stands in. Asked only of what faces up, the ground and the
 * tops of things: a wall would mostly find itself there, and has its own
 * darkening towards the ground. Looked for from a little higher than the
 * point, so the rounded edge of a block does not hide the block from itself.
 */
const SKY = `
uniform sampler2DShadow uOver;
uniform mat4 uAbove;
uniform vec2 uOverReach;
uniform float uDim;
float open() {
  vec3 at = (uAbove * vec4(vWorld.x, vWorld.y + 0.12, vWorld.z, 1.0)).xyz * 0.5 + 0.5;
  if (${INSIDE} || at.z < 0.0) return 1.0;
  float sum = 0.0;
  for (int index = 0; index < 16; index++) sum += texture(uOver, vec3(at.xy + DISC[index] * uOverReach, at.z));
  return sum / 16.0;
}`;

const fragment = (fine: boolean) => `#version 300 es
${fine ? FINE + SKY : shade(FOUR)}
uniform vec3 uInk[${INKS.length}];
uniform vec3 uSunDir;
uniform vec3 uSun;
uniform vec3 uSky;
uniform vec3 uGround;
in vec3 vNormal;
flat in vec2 vInk;
out vec4 outColor;
void main() {
  vec3 normal = normalize(vNormal);
  vec3 ink = uInk[int(vInk.x + 0.5)];
  float facing = max(dot(normal, uSunDir), 0.0);
  // A face turned away from the sun is dark whatever stands before it.
  float sun = facing > 0.0 ? facing * sunlit(${fine ? `1.0, ${SOFTEST.toFixed(1)}` : "1.6"}) : 0.0;
  vec3 around = mix(uGround, uSky, normal.y * 0.5 + 0.5);
  ${fine ? `float up = smoothstep(0.2, 0.7, normal.y);
  if (up > 0.0 && uDim > 0.0) around *= 1.0 - uDim * (1.0 - open()) * up;` : ""}
  vec3 light = around + uSun * sun;
  // Walls darken a little towards the ground they stand on.
  float seat = mix(0.82, 1.0, smoothstep(0.0, 1.5, vWorld.y));
  light *= mix(seat, 1.0, abs(normal.y));
  vec3 colour = mix(ink * light, ink, vInk.y);
  outColor = vec4(pow(colour, vec3(1.0 / 2.2)), 1.0);
}`;

/* The page under the scene: one patch around the tile, and nothing on it but the shadow that falls there. */
const CATCHER_VERTEX = `#version 300 es
layout(location = 0) in vec2 aCorner;
uniform mat4 uView;
uniform mat4 uLight;
uniform vec4 uPatch;
uniform float uFloor;
out vec3 vWorld;
out vec4 vLight;
void main() {
  vec4 world = vec4(uPatch.x + aCorner.x * uPatch.z, uFloor, uPatch.y + aCorner.y * uPatch.w, 1.0);
  vWorld = world.xyz;
  vLight = uLight * world;
  gl_Position = uView * world;
}`;
const catcher = (fine: boolean) => `#version 300 es
${fine ? FINE : shade(NINE)}
uniform float uStrength;
uniform vec3 uTint;
uniform vec2 uSize;
uniform vec4 uTile;
out vec4 outColor;
void main() {
  // It fades out before the edge of the canvas, which would cut it, and away
  // from the tile: only the tile's own shadow is wanted, not the long ones of
  // what stands on it.
  vec2 spot = gl_FragCoord.xy / uSize;
  float edge = smoothstep(0.0, 0.08, min(min(spot.x, 1.0 - spot.x), min(spot.y, 1.0 - spot.y)));
  vec2 away = max(abs(vWorld.xz - uTile.xy) - uTile.zw, 0.0);
  edge *= 1.0 - smoothstep(0.4, ${SHADOW_REACH.toFixed(1)}, length(away));
  // Most of the patch is past where the shadow has faded out: nothing is looked for there.
  if (edge <= 0.0) discard;
  float dark = (1.0 - sunlit(${fine ? `${SHARPEST_BELOW.toFixed(1)}, ${SOFTEST_BELOW.toFixed(1)}` : "3.0"})) * uStrength * edge;
  outColor = vec4(uTint * dark, dark);
}`;

const DEPTH_VERTEX = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 2) in uvec2 aInk;
layout(location = 3) in uint aNode;
${PLACEMENT}
uniform mat4 uLight;
void main() {
  // What throws no shadow is sent out of the sun's sight.
  gl_Position = aInk.y == 0u ? vec4(2.0, 2.0, 2.0, 1.0) : uLight * placement(aNode) * vec4(aPosition, 1.0);
}`;
const DEPTH_FRAGMENT = `#version 300 es
precision highp float;
void main() {}`;

/** One frame of a scene, as whoever plays it hands it over (play.ts). */
export interface Shot {
  /** The sixteen numbers of every part's place in the world, in the order of their slots; a part that is hidden has no size. */
  placements: Float32Array;
  /** How many of the scene's vertices to draw, from the first. */
  count: number;
  /** The world as the camera sees it, and as the sun does. */
  view: Mat4;
  light: Mat4;
  /** The world from straight above, for the sky's dimness; null for a scene with no ground of its own. */
  above: Mat4 | null;
  /** Towards the sun, one unit long. */
  sun: Vec3;
  /** The height of the page under the scene. */
  floor: number;
  /** Where the tile is and half its size: its shadow on the page fades out around it. */
  tile: readonly [x: number, z: number, halfWidth: number, halfDepth: number];
}

/** The colours of the light, which follow the page's theme. */
export interface Light {
  sun: Vec3;
  sky: Vec3;
  ground: Vec3;
  /** How dark the shadow on the page is, and its colour. */
  shadow: number;
  shadowTint: Vec3;
}

function compile(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "program");
  return program;
}

function uniforms<Name extends string>(gl: WebGL2RenderingContext, program: WebGLProgram, names: readonly Name[]): Record<Name, WebGLUniformLocation | null> {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<Name, WebGLUniformLocation | null>;
}

export class Renderer {
  readonly gl: WebGL2RenderingContext;
  private readonly paint: WebGLProgram;
  private readonly catcher: WebGLProgram;
  private readonly depth: WebGLProgram;
  private readonly paintAt;
  private readonly catcherAt;
  private readonly depthAt;
  private readonly scene: WebGLVertexArrayObject;
  private readonly sceneBuffer: WebGLBuffer;
  private readonly patch: WebGLVertexArrayObject;
  private readonly patchBuffer: WebGLBuffer;
  private readonly shadowMap: WebGLTexture;
  private readonly shadowFrame: WebGLFramebuffer;
  private readonly table: WebGLTexture;
  private readonly rows: number;
  /** What only the fine shadows need: the sun's picture read as plain depths, and the picture from above. */
  private readonly depths: WebGLSampler | null = null;
  private readonly overMap: WebGLTexture | null = null;
  private readonly overFrame: WebGLFramebuffer | null = null;
  private density = 0;
  /** The graphics card's own clock, where the browser hands it over, the frames being timed and what they took, in milliseconds. */
  private readonly clock: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null = null;
  private readonly timing: WebGLQuery[] = [];
  private readonly took: number[] = [];
  private frames = 0;

  /** `fine` asks for the shadows a machine with room to spare can afford. */
  constructor(readonly canvas: HTMLCanvasElement, mesh: Mesh, readonly fine = true) {
    const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: "low-power" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    this.rows = Math.max(1, mesh.nodes.length);
    this.paint = compile(gl, VERTEX, fragment(fine));
    this.catcher = compile(gl, CATCHER_VERTEX, catcher(fine));
    this.depth = compile(gl, DEPTH_VERTEX, DEPTH_FRAGMENT);
    this.paintAt = uniforms(gl, this.paint, ["uNodes", "uView", "uLight", "uShadow", "uDepths", "uSpread", "uOver", "uAbove", "uOverReach", "uDim", "uInk", "uSunDir", "uSun", "uSky", "uGround"]);
    this.catcherAt = uniforms(gl, this.catcher, ["uView", "uLight", "uPatch", "uFloor", "uShadow", "uDepths", "uSpread", "uStrength", "uTint", "uSize", "uTile"]);
    this.depthAt = uniforms(gl, this.depth, ["uNodes", "uLight"]);

    this.scene = gl.createVertexArray();
    gl.bindVertexArray(this.scene);
    this.sceneBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sceneBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, VERTEX_BYTES, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.BYTE, true, VERTEX_BYTES, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribIPointer(2, 2, gl.UNSIGNED_BYTE, VERTEX_BYTES, 16);
    gl.enableVertexAttribArray(3);
    gl.vertexAttribIPointer(3, 1, gl.UNSIGNED_SHORT, VERTEX_BYTES, 18);

    this.patch = gl.createVertexArray();
    gl.bindVertexArray(this.patch);
    this.patchBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.patchBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, 1, 1, -1, -1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0);

    // Where every part is: four texels a row, one row a part.
    this.table = gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 4, this.rows);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

    // A picture of depths only, which answers whether a point is nearer than what it shows there.
    const depthsOf = (unit: number, size: number): [WebGLTexture, WebGLFramebuffer] => {
      const map = gl.createTexture();
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, map);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, size, size);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      const frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      return [map, frame];
    };
    [this.shadowMap, this.shadowFrame] = depthsOf(gl.TEXTURE0, SHADOW_SIZE);
    if (fine) {
      // The sun's picture a second time, on a unit that hands back the depths themselves.
      this.depths = gl.createSampler();
      gl.samplerParameteri(this.depths, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.samplerParameteri(this.depths, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.samplerParameteri(this.depths, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(this.depths, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.samplerParameteri(this.depths, gl.TEXTURE_COMPARE_MODE, gl.NONE);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowMap);
      gl.bindSampler(2, this.depths);
      [this.overMap, this.overFrame] = depthsOf(gl.TEXTURE3, OVER_SIZE);
      // Only the fine picture has to prove it is not too dear.
      this.clock = gl.getExtension("EXT_disjoint_timer_query_webgl2");
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.activeTexture(gl.TEXTURE0);

    // What never changes from one frame to the next is said once.
    for (const [program, at] of [[this.paint, this.paintAt], [this.depth, this.depthAt]] as const) {
      gl.useProgram(program);
      gl.uniform1i(at.uNodes, 1);
    }
    for (const [program, at] of [[this.paint, this.paintAt], [this.catcher, this.catcherAt]] as const) {
      gl.useProgram(program);
      gl.uniform1i(at.uShadow, 0);
      gl.uniform1i(at.uDepths, 2);
    }
    gl.useProgram(this.paint);
    gl.uniform1i(this.paintAt.uOver, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.polygonOffset(1.5, 2);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  /**
   * Give the canvas as many pixels as its box on the page (CSS pixels) times
   * `density`, and make the box that many pixels exactly: one that ended on a
   * fraction of a pixel would have the browser stretch the picture to fit, and
   * blur all of it.
   */
  resize(width: number, height: number, density: number): void {
    const [wide, high] = [Math.round(width * density), Math.round(height * density)];
    if (this.canvas.width === wide && this.canvas.height === high && this.density === density) return;
    this.density = density;
    this.canvas.width = wide;
    this.canvas.height = high;
    this.canvas.style.width = `${wide / density}px`;
    this.canvas.style.height = `${high / density}px`;
  }

  /**
   * Milliseconds the graphics card spends on a frame of the scene once it is
   * all there: of the frames timed, one that three in four came under, so the
   * light frames of the entrance do not flatter it, nor a frame the card was
   * busy elsewhere for blacken it. Null until enough have come back, and
   * wherever the browser keeps it to itself.
   */
  get cost(): number | null {
    return this.took.length < TIMED ? null : [...this.took].sort((a, b) => a - b)[Math.floor(TIMED * 0.75)];
  }

  /** Read the timings that have come back, and time this frame if one more is wanted. */
  private time(): boolean {
    const { gl, clock, timing, took } = this;
    if (!clock || took.length >= TIMED) return false;
    while (timing.length > 0 && gl.getQueryParameter(timing[0], gl.QUERY_RESULT_AVAILABLE)) {
      const query = timing.shift()!;
      // A reading taken across an interruption of the card is worth nothing.
      if (!gl.getParameter(clock.GPU_DISJOINT_EXT)) took.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(query);
    }
    if (++this.frames % SPACED !== 0 || took.length + timing.length >= TIMED) return false;
    const query = gl.createQuery();
    gl.beginQuery(clock.TIME_ELAPSED_EXT, query);
    timing.push(query);
    return true;
  }

  /** Draw one frame; false when there is nothing to draw on. */
  render(shot: Shot, light: Light, inks: Float32Array): boolean {
    const { gl } = this;
    const { tile } = shot;
    if (gl.isContextLost() || this.canvas.width === 0 || this.canvas.height === 0) return false;
    const timed = this.time();

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.table);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 4, this.rows, gl.RGBA, gl.FLOAT, shot.placements);
    gl.activeTexture(gl.TEXTURE0);

    // What the sun sees. The slope of a face pushes it back a little, so it does not shade itself.
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFrame);
    gl.viewport(0, 0, SHADOW_SIZE, SHADOW_SIZE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.depth);
    gl.uniformMatrix4fv(this.depthAt.uLight, false, shot.light);
    gl.bindVertexArray(this.scene);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.drawArrays(gl.TRIANGLES, 0, shot.count);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    // What stands over what, seen from straight above: both sides of every face, the highest wins.
    const { light: sun, above } = shot;
    if (this.overFrame && above) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.overFrame);
      gl.viewport(0, 0, OVER_SIZE, OVER_SIZE);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(this.depthAt.uLight, false, above);
      gl.disable(gl.CULL_FACE);
      gl.drawArrays(gl.TRIANGLES, 0, shot.count);
      gl.enable(gl.CULL_FACE);
    }

    // What the camera sees.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    // The sun's picture measures its depth and its texels in its own units: one scene unit of blur, in texels, for each of its units of depth.
    const spread = this.fine ? (2 / Math.hypot(sun[2], sun[6], sun[10])) * SUN_BLUR * (SHADOW_SIZE * Math.hypot(sun[0], sun[4], sun[8]) / 2) : 0;

    gl.useProgram(this.paint);
    gl.uniformMatrix4fv(this.paintAt.uView, false, shot.view);
    gl.uniformMatrix4fv(this.paintAt.uLight, false, shot.light);
    if (this.fine) {
      gl.uniform1f(this.paintAt.uSpread, spread);
      gl.uniform1f(this.paintAt.uDim, above ? SKY_DIM : 0);
    }
    if (this.fine && above) {
      gl.uniformMatrix4fv(this.paintAt.uAbove, false, above);
      gl.uniform2f(this.paintAt.uOverReach, SKY_REACH * Math.hypot(above[0], above[4], above[8]) / 2, SKY_REACH * Math.hypot(above[1], above[5], above[9]) / 2);
    }
    gl.uniform3fv(this.paintAt.uInk, inks);
    gl.uniform3fv(this.paintAt.uSunDir, shot.sun);
    gl.uniform3fv(this.paintAt.uSun, light.sun);
    gl.uniform3fv(this.paintAt.uSky, light.sky);
    gl.uniform3fv(this.paintAt.uGround, light.ground);
    gl.drawArrays(gl.TRIANGLES, 0, shot.count);

    if (light.shadow > 0) {
      gl.useProgram(this.catcher);
      gl.uniformMatrix4fv(this.catcherAt.uView, false, shot.view);
      gl.uniformMatrix4fv(this.catcherAt.uLight, false, shot.light);
      if (this.fine) gl.uniform1f(this.catcherAt.uSpread, spread);
      // The patch stops where the shadow has faded out.
      gl.uniform4f(this.catcherAt.uPatch, tile[0], tile[1], tile[2] + SHADOW_REACH, tile[3] + SHADOW_REACH);
      gl.uniform1f(this.catcherAt.uFloor, shot.floor);
      gl.uniform1f(this.catcherAt.uStrength, light.shadow);
      gl.uniform3fv(this.catcherAt.uTint, light.shadowTint);
      gl.uniform2f(this.catcherAt.uSize, this.canvas.width, this.canvas.height);
      gl.uniform4fv(this.catcherAt.uTile, tile);
      gl.enable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.bindVertexArray(this.patch);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
    }
    if (timed) gl.endQuery(this.clock!.TIME_ELAPSED_EXT);
    return true;
  }

  /** Free what was made on the context, and the context itself: a browser only allows a few at a time. The canvas cannot be drawn on again. */
  dispose(): void {
    const { gl } = this;
    for (const program of [this.paint, this.catcher, this.depth]) gl.deleteProgram(program);
    gl.deleteVertexArray(this.scene);
    gl.deleteVertexArray(this.patch);
    gl.deleteBuffer(this.sceneBuffer);
    gl.deleteBuffer(this.patchBuffer);
    gl.deleteTexture(this.shadowMap);
    gl.deleteTexture(this.overMap);
    gl.deleteTexture(this.table);
    gl.deleteFramebuffer(this.shadowFrame);
    gl.deleteFramebuffer(this.overFrame);
    gl.deleteSampler(this.depths);
    for (const query of this.timing) gl.deleteQuery(query);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
