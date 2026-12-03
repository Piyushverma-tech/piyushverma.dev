/** Fullscreen triangle vertex shader shared by the Earth and nebula passes. */
export const FULLSCREEN_VERTEX = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0., 1.); }
`;
