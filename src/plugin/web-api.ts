/// <reference types="@figma/plugin-typings" />

// The Chrome bundle supplies this binding to the shared operation handlers.
// The Figma development plugin continues to use its native global directly.
let editorApi: PluginAPI;
export { editorApi as figma };

export function bindEditorApi(api: PluginAPI): void {
  editorApi = api;
}
