// Crops question blocks and reference pages from supplied solved-paper PDFs to JPEG using PDFKit
// (macOS, local build/extraction tool). Trims page headers/footers, side margins ("DO NOT WRITE IN
// THIS MARGIN") and blank whitespace above/below each crop.
//
//   swift apps/web/scripts/solved-papers/crop-pdf.swift <job.json>
import CoreGraphics
import Foundation
import ImageIO
import PDFKit
import UniformTypeIdentifiers

struct Crop: Decodable {
  let file: String
  let page: Int
  let top: Double
  let bottom: Double
  let left: Double?
  let right: Double?
}
struct Job: Decodable {
  let pdf: String
  let scale: Double
  let quality: Double
  let crops: [Crop]
}

func emit(_ object: [String: Any]) {
  let data = try! JSONSerialization.data(withJSONObject: object, options: [.sortedKeys])
  print(String(data: data, encoding: .utf8)!)
}

let job = try! JSONDecoder().decode(Job.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
guard let doc = PDFDocument(url: URL(fileURLWithPath: job.pdf)) else {
  FileHandle.standardError.write("Cannot open \(job.pdf)\n".data(using: .utf8)!)
  exit(1)
}

let padY = 10
let padX = 8

for crop in job.crops {
  guard let page = doc.page(at: crop.page - 1) else {
    emit(["file": crop.file, "empty": true])
    continue
  }
  let box = page.bounds(for: .mediaBox)
  let top = max(0, min(crop.top, box.height))
  let bottom = max(top, min(crop.bottom, box.height))
  let left = max(0, min(crop.left ?? 0, box.width))
  let right = max(left, min(crop.right ?? box.width, box.width))

  let width = Int(((right - left) * job.scale).rounded())
  let height = Int(((bottom - top) * job.scale).rounded())
  if width < 16 || height < 8 {
    emit(["file": crop.file, "empty": true])
    continue
  }

  let space = CGColorSpaceCreateDeviceRGB()
  guard let ctx = CGContext(
    data: nil,
    width: width,
    height: height,
    bitsPerComponent: 8,
    bytesPerRow: width * 4,
    space: space,
    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue
  ) else { continue }

  ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
  ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
  ctx.scaleBy(x: job.scale, y: job.scale)
  // PDF space originates at bottom-left: shift desired crop rect to (0, 0).
  ctx.translateBy(x: -box.minX - left, y: -(box.height - bottom) - box.minY)
  page.draw(with: .mediaBox, to: ctx)

  // Trim blank white rows above and below the content (ignore faint watermarks >= 224).
  let pixels = ctx.data!.bindMemory(to: UInt8.self, capacity: width * height * 4)
  func isBlankRow(_ row: Int) -> Bool {
    var darkCount = 0
    var x = 0
    while x < width {
      let i = (row * width + x) * 4
      if pixels[i] < 215 || pixels[i + 1] < 215 || pixels[i + 2] < 215 {
        darkCount += 1
        if darkCount >= 2 { return false }
      }
      x += 1
    }
    return true
  }

  var first = 0
  while first < height && isBlankRow(first) { first += 1 }
  var last = height - 1
  while last > first && isBlankRow(last) { last -= 1 }

  // Skip empty or sliver crops (less than ~14px tall at 2x).
  if first >= height || last - first < 14 {
    emit(["file": crop.file, "empty": true])
    continue
  }

  let y0 = max(0, first - padY)
  let y1 = min(height - 1, last + padY)
  let cropRect = CGRect(x: 0, y: y0, width: width, height: y1 - y0 + 1)
  guard let image = ctx.makeImage()?.cropping(to: cropRect) else { continue }

  let url = URL(fileURLWithPath: crop.file)
  try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
  guard let dest = CGImageDestinationCreateWithURL(url as CFURL, UTType.jpeg.identifier as CFString, 1, nil) else { continue }
  CGImageDestinationAddImage(dest, image, [kCGImageDestinationLossyCompressionQuality: job.quality] as CFDictionary)
  CGImageDestinationFinalize(dest)
  emit(["file": crop.file, "width": image.width, "height": image.height])
}
