// tools/theme/recolour-sheet.mjs
//
// The canonical transform lives in build/recolour-sheet.mjs, not here.
// Gruntfile.js ships (it's part of the PR) and dynamically imports the
// build/ module to run the recolour after `sprite:all`; tools/theme/ does
// NOT ship (see .git/info/exclude and tools/theme/README.md). A shipped
// Gruntfile referencing a non-shipped path is a broken build on a fresh
// clone, so the real logic cannot live here.
//
// This file exists purely so the transform is importable and unit-testable
// from this (unshipped) dev-tooling tree, per Task 11's deliverable list.
// It adds no logic of its own.
export * from "../../build/recolour-sheet.mjs";
