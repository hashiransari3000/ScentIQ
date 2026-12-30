// Port of the fitted word + character TF-IDF / linear SVM search classifier.
export function classifier({ parts, models, notes, families }) {
  let offset = 0
  for (const p of parts) {
    p.index = new Map(p.words.map((word, i) => [word, i]))
    p.offset = offset
    offset += p.words.length
    delete p.words
  }
  function features(s) {
    const tokens = s.match(/[a-z0-9_]{2,}/g) || []
    const words = tokens.concat(tokens.slice(1).map((x, i) => tokens[i] + ' ' + x)),
      chars = []
    for (const token of s.trim().split(/\s+/).filter(Boolean)) {
      const pad = ' ' + token + ' '
      for (let n = 2; n <= 5; n++) {
        if (n >= pad.length) {
          chars.push(pad)
          break
        }
        for (let j = 0; j <= pad.length - n; j++) chars.push(pad.slice(j, j + n))
      }
    }
    return [words, chars].flatMap((seq, j) => {
      const p = parts[j],
        counts = new Map()
      for (const token of seq) {
        const i = p.index.get(token)
        if (i != null) counts.set(i, (counts.get(i) || 0) + 1)
      }
      const vals = [...counts].map(([i, n]) => [i + p.offset, (1 + Math.log(n)) * p.idf[i]])
      const norm = Math.sqrt(vals.reduce((a, b) => a + b[1] ** 2, 0)) || 1
      return vals.map(([i, w]) => [i, (w * (j ? 1.5 : 1)) / norm])
    })
  }
  function predict(s) {
    const out = {},
      x = features(s)
    for (const [field, m] of Object.entries(models)) {
      let top = 0
      for (let c = 0; c < m.labels.length; c++) {
        const margin = x.reduce((sum, [i, w]) => sum + (w * m.coef[c][i]) / 1e6, m.bias[c])
        if (margin > top) {
          out[field] = m.labels[c]
          top = margin
        }
      }
      if (
        !out[field] ||
        (field === 'taste' &&
          top <= 0.4 &&
          !new RegExp('\\b(?:' + families[out[field]] + ')\\b').test(s))
      )
        delete out[field]
    }
    return out
  }
  return function interpret(query) {
    let s = query
      .toLowerCase()
      .replace(/[’']/g, '')
      .replace(/[?,!]/g, ' ')
      .replace(/\b(nhi|nai|ni|nahin)\b/g, 'nahi')
      .replace(/\b(k|ky|kay)\s+(lye|liye|lie|liay)\b/g, 'ke liye')
      .replace(/\b(purfume|perfme|perfum)\b/g, 'perfume')
      .replace(/\b(grmion|garmio|garmiyon)\b/g, 'garmiyon')
      .replace(/\s+/g, ' ')
      .trim()
    const attrs = {}
    if (/\b(pkr|rupees|rs)\b/.test(s)) return { warning: 'Please use a budget in USD.' }
    s = s.replace(
      /\$?(\d+(?:\.\d+)?)\s*(?:se|to|aur|-)\s*\$?(\d+(?:\.\d+)?)\s*(?:usd|dollars?)?/,
      (all, a, b) => {
        attrs.min_budget = +a
        attrs.budget = +b
        return ' '
      },
    )
    if (attrs.budget == null)
      s = s.replace(
        /(?:(under|below|less than|up to|budget|within)\s*)?(\$)?(\d+(?:\.\d+)?)\s*(\$|usd|dollars?)?\s*(se kam|sy kam|tak|tk)?/,
        (all, prefix, unit, n, post, lim) => {
          if (!prefix && !unit && !post && !lim) return all
          attrs.budget = +n
          if (/under|below|less than/.test(prefix || '') || /kam/.test(lim || '')) attrs.strict = true
          return ' '
        },
      )
    if (attrs.budget !== undefined && (!attrs.budget || attrs.min_budget > attrs.budget))
      return { warning: 'Please check your USD price range.' }
    if (/\b(unisex|dono gender|any gender)\b/.test(s)) attrs.gender = 'unisex'
    else if (/\b(womens?|woman|girls?|ladies|female|larki\w*|ladki\w*|for her)\b/.test(s))
      attrs.gender = 'female'
    else if (/\b(mens?|man|boys?|male|lark[ao]\w*|mard\w*|for him)\b/.test(s)) attrs.gender = 'male'
    if (
      /\b(long[ -]?lasting|lasts all day|der t[ak]+|pura din|poora din|achi lasting|lasting (b |bhi )?achi|sara din)\b/.test(
        s,
      )
    )
      attrs.lasting = true
    if (
      /\b(halka|halki|hlka|soft|mild|subtle|gentle|light scent|not (too )?strong|tez (na|nahi))\b/.test(
        s,
      )
    )
      attrs.strength = 'Soft'
    else if (/\b(tez|bold|strong|loud)\b/.test(s)) attrs.strength = 'Bold'
    const negative = '(?:without|no|avoid|bina|baghair|na|not|dont want|nahi chahiye)'
    const after = '(?:na ho|nahi|mat dena|mat dikhana|se parhez|ke baghair)'
    function add(k, v) {
      attrs[k] = [...new Set([...(attrs[k] || []), v])]
    }
    for (const [dict, kind] of [
      [notes, 'omit'],
      [families, 'avoid'],
    ]) {
      for (const [v, pat] of Object.entries(dict)) {
        const ban = new RegExp(
          '\\b(?:' +
            negative +
            '\\s+(?:too |zyada |bohat )?(?:' +
            pat +
            ')|(?:' +
            pat +
            ')\\s+(?:bilkul )?' +
            after +
            ')\\b',
          'g',
        )
        s = s.replace(ban, () => {
          add(kind, v)
          return ' '
        })
        if (kind === 'omit' && new RegExp('\\b(?:' + pat + ')\\b').test(s)) add('note', v)
      }
    }
    s = s.replace(/\s+/g, ' ').trim()
    const correction = s.match(/^(.{1,90}?) nahi (?:balkay |balke |balki )?(.+)/)
    if (correction && predict(correction[1]).occasion) s = correction[2]
    const pred = predict(s),
      pieces = s.split(/\s+(?:aur|and|plus|or|ya|&)\s+|[+/]/).filter(Boolean)
    if (pieces.length > 1 && pieces.length <= 5) {
      const clauses = pieces.map(predict)
      for (const k of ['taste', 'season', 'occasion']) {
        const values = [...new Set(clauses.map((p) => p[k]).filter(Boolean))]
        if (values.length > 1 && (!pred[k] || values.includes(pred[k]))) pred[k] = values
      }
    }
    if (attrs.avoid && pred.taste) {
      const keep = [pred.taste].flat().filter((t) => !attrs.avoid.includes(t))
      if (!keep.length) delete pred.taste
      else pred.taste = keep.length === 1 ? keep[0] : keep
    }
    return { ...pred, ...attrs }
  }
}
