// Only correctness checks: a name used but never defined or imported is a bug waiting for a user to find it.
import globals from 'globals';
export default [
  {ignores:['dist/**','node_modules/**','test-results/**','legacy/**']},
  {files:['src/**/*.js'],languageOptions:{ecmaVersion:2023,sourceType:'module',globals:{...globals.browser}},
    rules:{'no-undef':['error',{typeof:true}],'no-import-assign':'error','no-const-assign':'error','no-dupe-keys':'error','no-unreachable':'error'}},
  {files:['src/sw.js'],languageOptions:{globals:{...globals.serviceworker,__VERSION__:'readonly',__PRECACHE__:'readonly'}}}
];
