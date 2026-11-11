// Transient UI state shared between screens (never saved).
export const ui={
  animateNext:true,justDone:null,          // motion runs only on tab changes, never on every re-render
  planEditing:false,draft:null,            // plan form
  planTarget:'self',planStudent:null,      // a teacher writing a plan for a student
  moreOpen:false,moreRev:false,focusKey:null,
  lockUntil:0                              // double-tap guard
};
