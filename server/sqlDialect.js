function toPostgresSql(sql) {
  let parameter = 0;
  let inString = false;
  let converted = '';
  for (let i = 0; i < sql.length; i += 1) {
    const character = sql[i];
    if (character === "'" && inString && sql[i + 1] === "'") {
      converted += "''";
      i += 1;
      continue;
    }
    if (character === "'") inString = !inString;
    if (character === '?' && !inString) {
      parameter += 1;
      converted += `$${parameter}`;
    } else {
      converted += character;
    }
  }

  return converted
    .replace(/datetime\(\s*'now'\s*,\s*'localtime'\s*\)/gi, 'LOCALTIMESTAMP')
    .replace(/datetime\(\s*'now'\s*\)/gi, 'CURRENT_TIMESTAMP')
    .replace(/datetime\(\s*'now'\s*,\s*'(-?\d+\s+days?)'\s*\)/gi, "CURRENT_TIMESTAMP + INTERVAL '$1'")
    .replace(/date\(\s*'now'\s*,\s*'localtime'\s*\)/gi, 'CURRENT_DATE')
    .replace(/\s+COLLATE\s+NOCASE/gi, '');
}

module.exports = { toPostgresSql };
