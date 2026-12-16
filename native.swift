// macOS local font descriptor smoke test. No system installation.
import Foundation
import CoreText

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let provider = CGDataProvider(url: url as CFURL)!
let font = CTFontCreateWithGraphicsFont(CGFont(provider)!, 1000, nil, nil)
let attrs = [NSAttributedString.Key(kCTFontAttributeName as String):font]
let defaults = ["15500 156f1 15501 156f0 15502", "58 15500 156f0 1d2e4 58", "15500 156f9 156f4 15701", "15500 156f0 15501 15502 156f1 15503"]
let sequences = CommandLine.arguments.count > 2 ? Array(CommandLine.arguments.dropFirst(2)) : defaults
for seq in sequences {
    let scalars = seq.split(separator:" ").map {Unicode.Scalar(UInt32($0,radix:16)!)!}
    let text = String(String.UnicodeScalarView(scalars))
    let line = CTLineCreateWithAttributedString(NSAttributedString(string:text, attributes:attrs))
    print(seq, "characters",text.count,"width", CTLineGetTypographicBounds(line,nil,nil,nil))
    for run in CTLineGetGlyphRuns(line) as! [CTRun] {
        let n=CTRunGetGlyphCount(run)
        var glyphs=[CGGlyph](repeating:0,count:n)
        var pts=[CGPoint](repeating:.zero,count:n)
        let range=CFRangeMake(0,n)
        CTRunGetGlyphs(run,range,&glyphs)
        CTRunGetPositions(run,range,&pts)
        let used=(CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName] as! CTFont
        print(CTFontCopyPostScriptName(used),glyphs,pts)
    }
}
