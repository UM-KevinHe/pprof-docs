"""API pages for pprof_py, read with the standard library's ast from the class docstrings (numpy style)."""
import ast, json, re, subprocess
from pathlib import Path

ROOT = Path.cwd()
REPO = ROOT / '.repos' / 'pprof_py'
CFG = json.loads((ROOT / 'scripts' / 'api-symbols.json').read_text())['python']
PIN = next(r for r in json.loads((ROOT / 'repos.json').read_text()) if r['name'] == 'pprof_py')

def sha():
    try:
        return subprocess.check_output(['git', 'rev-parse', 'HEAD'], cwd=REPO, text=True).strip()
    except Exception:
        return PIN['commit']

def sections(doc):
    lines, out, cur, i = doc.splitlines(), {'': []}, '', 0
    while i < len(lines):
        if lines[i].strip() and i + 1 < len(lines) and re.match(r'^\s*-{3,}\s*$', lines[i + 1]):
            cur = lines[i].strip(); out[cur] = []; i += 2; continue
        out[cur].append(lines[i]); i += 1
    return out

def params(lines):
    res, cur = [], None
    for l in lines:
        bullet = re.match(r'^-\s*(\w+)\s*:\s*(.+)$', l)   # also "- name: type, default=x", as some classes write them
        if l and not l.startswith(' ') and (' : ' in l or bullet):
            name, typ = (bullet.group(1), bullet.group(2)) if bullet else l.split(' : ', 1)
            m = re.search(r',?\s*default\s*[=:]?\s*(.+)$', typ)
            cur = {'name': name.strip(), 'type': (typ[:m.start()] if m else typ).strip().rstrip(','),
                   'default': re.sub(r'``(.+?)``', r'\1', m.group(1).strip()) if m else None, 'description': ''}
            res.append(cur)
        elif cur is not None and l.strip():
            cur['description'] += ' ' + l.strip()
    for p in res:
        p['description'] = p['description'].strip()
    return res

def paragraphs(lines):
    # a docstring's "- item" lines become paragraphs of their own instead of running together;
    # "* item" lines, an RST list, become paragraphs marked "• ", which the API page shows as a list;
    # RST's "::" before a literal block is shown as ":", or dropped after a space ("text ::"), as RST renders it
    text = re.sub(r'(^|\n)-\s+', '\n\n', '\n'.join(lines))
    text = re.sub(r'(\S)( ?)::[ \t]*(?=\n|$)', lambda m: m.group(1) + ('' if m.group(2) else ':'), text)
    text = re.sub(r'(^|\n)\*\s+', '\n\n\u2022 ', text)
    return [re.sub(r'\s+', ' ', p).strip() for p in text.split('\n\n') if p.strip()]

ROLE = re.compile(r':(?:py:)?(func|meth|class|attr|mod|obj|data|exc|math):`(~?)([^`]+)`')

def rst(t):
    """reStructuredText's inline markup to the site's: ``literal`` and roles become `code`, :math: becomes $TeX$."""
    if not isinstance(t, str):
        return t
    def role(m):
        kind, tilde, target = m.groups()
        if kind == 'math':
            return '$%s$' % target
        name = target.split('.')[-1] if tilde else target
        return '`%s%s`' % (name, '()' if kind in ('func', 'meth') and not name.endswith(')') else '')
    return re.sub(r'``(.+?)``', r'`\1`', ROLE.sub(role, t), flags=re.S)

def tidy(out):
    out['summary'] = rst(out['summary'])
    out['description'] = [rst(p) for p in out['description']]
    for g in out['paramGroups']:
        for p in g['params']:
            p['description'] = rst(p['description'])
    for a in out['attributes']:
        a['name'] = re.sub(r'``(.+?)``', r'\1', a['name'])      # names are shown as code already
        if 'description' in a:
            a['description'] = rst(a['description'])
    for m in out['methods']:
        m['summary'] = rst(m['summary'])
    return out

def show(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return '"%s"' % node.value
    return ast.unparse(node)

def signature(fn):
    a = fn.args
    pos = a.args[1:] if a.args and a.args[0].arg in ('self', 'cls') else a.args   # a method's own first argument
    defaults = [None] * (len(pos) - len(a.defaults)) + list(a.defaults)
    parts = [x.arg + ('=' + show(d) if d is not None else '') for x, d in zip(pos, defaults)]
    if a.vararg:
        parts.append('*' + a.vararg.arg)
    if a.kwonlyargs:
        parts += ([] if a.vararg else ['*']) + [x.arg + ('=' + show(d) if d is not None else '')
                                               for x, d in zip(a.kwonlyargs, a.kw_defaults)]
    if a.kwarg:
        parts.append('**' + a.kwarg.arg)
    return parts

def example(cfg):
    if 'example' not in cfg:
        return None
    text = (REPO / cfg['example']['file']).read_text()
    i = text.find(cfg['example']['after'])
    m = re.search(r'```python\n(.*?)\n```', text[i:], re.S) if i >= 0 else None
    return {'language': 'python', 'code': m.group(1) if m else '', 'source': cfg['example']['file']}

version = re.search(r'__version__\s*=\s*"([^"]+)"', (REPO / 'pprof_py' / '__init__.py').read_text()).group(1)
for cfg in CFG:
    path = REPO / cfg['file']
    src = path.read_text()
    tree = ast.parse(src)
    cls = next(n for n in ast.walk(tree) if isinstance(n, ast.ClassDef) and n.name == cfg['symbol'])
    doc = sections(ast.get_docstring(cls) or '')
    methods = {f.name: f for f in cls.body if isinstance(f, ast.FunctionDef)}
    ctor, fit = methods.get('__init__'), methods.get('fit')
    ctor_doc = params(doc.get('Parameters', []))
    sig_defaults = dict(p.split('=', 1) for p in signature(ctor) if '=' in p) if ctor else {}
    for p in ctor_doc:
        if p['default'] is None and p['name'] in sig_defaults:
            p['default'] = sig_defaults[p['name']]
    groups = [{'title': 'Constructor', 'params': ctor_doc}]
    sigs = [f"class {cfg['symbol']}({', '.join(signature(ctor))})"] if ctor else []
    if fit:
        groups.append({'title': 'fit()', 'params': params(sections(ast.get_docstring(fit) or '').get('Parameters', []))})
        sigs.append(f"{cfg['symbol']}.fit({', '.join(signature(fit))})")
    notes = '\n'.join(doc.get('Notes', []))
    attrs = [{'name': a['name'], 'description': a['description']} for a in params(doc.get('Attributes', []))]
    attrs += [{'name': n} for n in re.findall(r'``(\w+_)``', notes) if n not in {a['name'] for a in attrs}]
    public = [f for n, f in methods.items() if not n.startswith('_') and n != 'fit']
    summary_paras = paragraphs(doc.get('', []))
    out = {
        'lang': 'python', 'package': 'pprof_py', 'version': version, 'symbol': cfg['symbol'], 'title': cfg['symbol'], 'model': cfg.get('model'),
        'summary': summary_paras[0] if summary_paras else '', 'description': summary_paras[1:],
        'signatures': sigs, 'paramGroups': groups, 'attributes': attrs,
        'methods': [{'name': f.name, 'signature': f"{f.name}({', '.join(signature(f))})",
                     'summary': (ast.get_docstring(f) or '').strip().split('\n')[0]} for f in public],
        'example': example(cfg),
        'source': {'repo': 'UM-KevinHe/pprof_py', 'path': cfg['file'], 'commit': sha(),
                   'url': f"https://github.com/UM-KevinHe/pprof_py/blob/{sha()}/{cfg['file']}#L{cls.lineno}"},
    }
    target = ROOT / 'generated' / 'api' / 'python' / f"{cfg['symbol']}.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(tidy(out), indent=2) + '\n')
    print('  wrote generated/api/python/%s.json' % cfg['symbol'])
