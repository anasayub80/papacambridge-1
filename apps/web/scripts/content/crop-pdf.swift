// Crops regions of a PDF's pages to JPEG with PDFKit (macOS, local only; nothing leaves the machine).
// Used by the content importer to make one image per question and per mark scheme.
//
//   swift apps/web/scripts/content/crop-pdf.swift <job.json>
//
// job.json: { "pdf": path, "scale": 2, "quality": 0.82,
//             "crops": [{ "file": out.jpg, "page": 1, "top": 60, "bottom": 400 }] }
// top/bottom are points from the top of the page. Blank rows above and below the content are
// trimmed (a few pixels of padding kept). Prints one JSON line per crop: { file, width, height }
// or { file, empty: true } when the region holds nothing.
import CoreGraphics
import Foundation
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct Crop: Decodable { let file: String; let page: Int; let top: Double; let bottom: Double }
struct Job: Decodable { let pdf: String; let scale: Double; let quality: Double; let crops: [Crop] }

func emit(_ object: [String: Any]) {
  let data = try! JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
  print(String(data: data, encoding: .utf8)!)
}

let job = try! JSONDecoder().decode(Job.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
guard let doc = PDFDocument(url: URL(fileURLWithPath: job.pdf)) else {
  FileHandle.standardError.write("Cannot open \(job.pdf)\n".data(using: .utf8)!)
  exit(1)
}

let pad = 8
for crop in job.crops {
  guard let page = doc.page(at: crop.page - 1) else { emit(["file": crop.file, "empty": true]); continue }
  let box = page.bounds(for: .mediaBox)
  let top = max(0, min(crop.top, box.height))
  let bottom = max(top, min(crop.bottom, box.height))
  let width = Int((box.width * job.scale).rounded())
  let height = Int(((bottom - top) * job.scale).rounded())
  if height < 4 { emit(["file": crop.file, "empty": true]); continue }

  let space = CGColorSpaceCreateDeviceRGB()
  guard let ctx = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4, space: space, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue) else { continue }
  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
  ctx.scaleBy(x: job.scale, y: job.scale)
  // PDF space starts at the bottom: move the region's bottom edge to the context's origin.
  ctx.translateBy(x: -box.minX, y: -(box.height - bottom) - box.minY)
  page.draw(with: .mediaBox, to: ctx)

  // Trim blank rows (every pixel near white) above and below the content.
  let pixels = ctx.data!.bindMemory(to: UInt8.self, capacity: width * height * 4)
  func blank(_ row: Int) -> Bool {
    var x = 0
    while x < width {
      let i = (row * width + x) * 4
      if pixels[i] < 232 || pixels[i + 1] < 232 || pixels[i + 2] < 232 { return false }
      x += 1
    }
    return true
  }
  var first = 0
  while first < height && blank(first) { first += 1 }
  var last = height - 1
  while last > first && blank(last) { last -= 1 }
  // Nothing, or only a sliver (the edge of a box from the next part of the page): no image.
  if first >= height || last - first < 12 { emit(["file": crop.file, "empty": true]); continue }
  let y0 = max(0, first - pad)
  let y1 = min(height - 1, last + pad)
  guard let image = ctx.makeImage()?.cropping(to: CGRect(x: 0, y: y0, width: width, height: y1 - y0 + 1)) else { continue }

  let url = URL(fileURLWithPath: crop.file)
  try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
  CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: job.quality] as CFDictionary)
  CGImageDestinationFinalize(dest)
  emit(["file": crop.file, "width": image.width, "height": image.height])
}
