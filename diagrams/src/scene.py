"""Tiny scene model rendered to BOTH an SVG and a draw.io (mxGraph) file, so the two always match."""
from xml.sax.saxutils import escape
FONT = "Roboto, 'Google Sans', Arial, sans-serif"

class Scene:
    def __init__(self, w, h, title):
        self.w, self.h, self.title, self.items = w, h, title, []
    def rect(self, x, y, w, h, fill="#FFFFFF", stroke="#DADCE0", text="", size=13, bold=False, color="#202124",
             rx=10, sw=1.5, dash=False, valign="middle", shadow=False, italic=False):
        self.items.append(("rect", dict(x=x, y=y, w=w, h=h, fill=fill, stroke=stroke, text=text, size=size, bold=bold,
                                       color=color, rx=rx, sw=sw, dash=dash, valign=valign, shadow=shadow, italic=italic)))
    def text(self, x, y, text, size=12, bold=False, color="#202124", anchor="start", italic=False, rot=0):
        self.items.append(("text", dict(x=x, y=y, text=text, size=size, bold=bold, color=color, anchor=anchor, italic=italic, rot=rot)))
    def line(self, pts, color="#5F6368", sw=1.8, dash=False, arrow=True, both=False):
        self.items.append(("line", dict(pts=pts, color=color, sw=sw, dash=dash, arrow=arrow, both=both)))
    def circle(self, cx, cy, r, fill, text="", color="#FFFFFF", size=12):
        self.items.append(("circle", dict(cx=cx, cy=cy, r=r, fill=fill, text=text, color=color, size=size)))

    # ------------------------------------------------------------------ SVG
    def svg(self):
        o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{self.w}" height="{self.h}" viewBox="0 0 {self.w} {self.h}" font-family="{FONT}">',
             f'<title>{escape(self.title)}</title>',
             '<defs><filter id="sh" x="-5%" y="-5%" width="115%" height="125%"><feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#3C4043" flood-opacity="0.18"/></filter>'
             '<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>',
             f'<rect width="{self.w}" height="{self.h}" fill="#FFFFFF"/>']
        for kind, a in self.items:
            if kind == "rect":
                f = ' filter="url(#sh)"' if a["shadow"] else ''
                d = ' stroke-dasharray="7 5"' if a["dash"] else ''
                o.append(f'<rect x="{a["x"]}" y="{a["y"]}" width="{a["w"]}" height="{a["h"]}" rx="{a["rx"]}" fill="{a["fill"]}" stroke="{a["stroke"]}" stroke-width="{a["sw"]}"{d}{f}/>')
                if a["text"]:
                    lines = a["text"].split("\n"); lh = a["size"] * 1.32
                    if a["valign"] == "top": y0 = a["y"] + 10 + a["size"]
                    else: y0 = a["y"] + a["h"] / 2 - (len(lines) - 1) * lh / 2 + a["size"] * 0.35
                    wt = ' font-weight="700"' if a["bold"] else ''
                    it = ' font-style="italic"' if a["italic"] else ''
                    tx = a["x"] + (12 if a["valign"] == "top" else a["w"] / 2)
                    an = "start" if a["valign"] == "top" else "middle"
                    o.append(f'<text x="{tx}" text-anchor="{an}" font-size="{a["size"]}" fill="{a["color"]}"{wt}{it}>' +
                             "".join(f'<tspan x="{tx}" y="{y0 + i * lh:.1f}">{escape(l)}</tspan>' for i, l in enumerate(lines)) + '</text>')
            elif kind == "text":
                lines = a["text"].split("\n"); lh = a["size"] * 1.35
                wt = ' font-weight="700"' if a["bold"] else ''
                it = ' font-style="italic"' if a["italic"] else ''
                tr = f' transform="rotate({a["rot"]} {a["x"]} {a["y"]})"' if a["rot"] else ''
                o.append(f'<text text-anchor="{a["anchor"]}" font-size="{a["size"]}" fill="{a["color"]}"{wt}{it}{tr}>' +
                         "".join(f'<tspan x="{a["x"]}" y="{a["y"] + i * lh:.1f}">{escape(l)}</tspan>' for i, l in enumerate(lines)) + '</text>')
            elif kind == "line":
                pts = " ".join(f"{x},{y}" for x, y in a["pts"]); d = ' stroke-dasharray="6 4"' if a["dash"] else ''
                ms = ' marker-end="url(#ar)"' if a["arrow"] else ''
                if a["both"]: ms += ' marker-start="url(#ar)"'
                o.append(f'<polyline points="{pts}" fill="none" stroke="{a["color"]}" stroke-width="{a["sw"]}" stroke-linejoin="round"{d}{ms}/>')
            elif kind == "circle":
                o.append(f'<circle cx="{a["cx"]}" cy="{a["cy"]}" r="{a["r"]}" fill="{a["fill"]}"/>')
                if a["text"]:
                    o.append(f'<text x="{a["cx"]}" y="{a["cy"] + a["size"] * 0.36}" text-anchor="middle" font-size="{a["size"]}" font-weight="700" fill="{a["color"]}">{escape(a["text"])}</text>')
        o.append('</svg>')
        return "\n".join(o)

    # ------------------------------------------------------------------ draw.io
    def drawio(self):
        cells, n = [], 2
        def nid():
            nonlocal n; n += 1; return f"c{n}"
        def html(t): return escape(t, {'"': "&quot;"}).replace("\n", "&lt;br&gt;")
        for kind, a in self.items:
            if kind == "rect":
                st = (f"rounded=1;arcSize={min(50, a['rx'] * 100 / max(1, min(a['w'], a['h'])))};whiteSpace=wrap;html=1;fillColor={a['fill']};strokeColor={a['stroke']};"
                      f"strokeWidth={a['sw']};fontSize={a['size']};fontColor={a['color']};fontFamily=Roboto;{'fontStyle=1;' if a['bold'] else ''}"
                      f"{'dashed=1;' if a['dash'] else ''}{'shadow=1;' if a['shadow'] else ''}{'verticalAlign=top;align=left;spacingLeft=8;spacingTop=4;' if a['valign']=='top' else ''}")
                cells.append(f'<mxCell id="{nid()}" value="{html(a["text"])}" style="{st}" vertex="1" parent="1"><mxGeometry x="{a["x"]}" y="{a["y"]}" width="{a["w"]}" height="{a["h"]}" as="geometry"/></mxCell>')
            elif kind == "text":
                lines = a["text"].split("\n"); h = len(lines) * a["size"] * 1.35 + 4
                w = max(len(l) for l in lines) * a["size"] * 0.62 + 12
                x = a["x"] if a["anchor"] == "start" else (a["x"] - w / 2 if a["anchor"] == "middle" else a["x"] - w)
                al = {"start": "left", "middle": "center", "end": "right"}[a["anchor"]]
                st = (f"text;html=1;whiteSpace=nowrap;align={al};verticalAlign=top;strokeColor=none;fillColor=none;fontSize={a['size']};fontColor={a['color']};"
                      f"fontFamily=Roboto;spacing=0;{'fontStyle=1;' if a['bold'] else ''}{'fontStyle=2;' if a['italic'] else ''}{'rotation=%d;' % a['rot'] if a['rot'] else ''}")
                cells.append(f'<mxCell id="{nid()}" value="{html(a["text"])}" style="{st}" vertex="1" parent="1"><mxGeometry x="{x:.0f}" y="{a["y"] - a["size"]:.0f}" width="{w:.0f}" height="{h:.0f}" as="geometry"/></mxCell>')
            elif kind == "line":
                st = (f"endArrow={'block' if a['arrow'] else 'none'};endFill=1;{'startArrow=block;startFill=1;' if a['both'] else ''}html=1;rounded=0;"
                      f"strokeColor={a['color']};strokeWidth={a['sw']};{'dashed=1;' if a['dash'] else ''}")
                p = a["pts"]; mid = "".join(f'<mxPoint x="{x}" y="{y}"/>' for x, y in p[1:-1])
                arr = f'<Array as="points">{mid}</Array>' if mid else ''
                cells.append(f'<mxCell id="{nid()}" value="" style="{st}" edge="1" parent="1"><mxGeometry relative="1" as="geometry">'
                             f'<mxPoint x="{p[0][0]}" y="{p[0][1]}" as="sourcePoint"/><mxPoint x="{p[-1][0]}" y="{p[-1][1]}" as="targetPoint"/>{arr}</mxGeometry></mxCell>')
            elif kind == "circle":
                st = f"ellipse;whiteSpace=wrap;html=1;fillColor={a['fill']};strokeColor=none;fontColor={a['color']};fontSize={a['size']};fontStyle=1;fontFamily=Roboto;"
                cells.append(f'<mxCell id="{nid()}" value="{escape(a["text"])}" style="{st}" vertex="1" parent="1"><mxGeometry x="{a["cx"]-a["r"]}" y="{a["cy"]-a["r"]}" width="{2*a["r"]}" height="{2*a["r"]}" as="geometry"/></mxCell>')
        return ('<?xml version="1.0" encoding="UTF-8"?>\n<mxfile host="app.diagrams.net" version="24.0.0"><diagram name="' + escape(self.title) + '" id="d1">'
                f'<mxGraphModel dx="1400" dy="900" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="{self.w}" pageHeight="{self.h}" background="#FFFFFF" math="0" shadow="0">'
                '<root><mxCell id="0"/><mxCell id="1" parent="0"/>' + "".join(cells) + '</root></mxGraphModel></diagram></mxfile>')
