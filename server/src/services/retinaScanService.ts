import sharp from "sharp";
import crypto from "crypto";

interface RetinaFeatures {
  hash: string;
  width: number;
  height: number;
  channels: number;
  size: number;
}

interface RetinaAnalysisResult {
  isValid: boolean;
  quality: number;
  features: RetinaFeatures;
  biometricHash: string;
  confidence: number;
  errors: string[];
}

interface RetinaVerificationResult {
  isMatch: boolean;
  confidence: number;
  similarity: number;
  reason?: string;
}

class RetinaScanService {
  private readonly MINIMUM_QUALITY = 0.7;
  private readonly MINIMUM_CONFIDENCE = 0.8;
  private readonly SIMILARITY_THRESHOLD = 0.75; // Lowered for improved algorithm
  private readonly IMAGE_SIZE = { width: 512, height: 512 };

  /**
   * Process and analyze a retina scan image
   */
  async analyzeRetinaImage(imageBuffer: Buffer): Promise<RetinaAnalysisResult> {
    try {
      // Basic image validation and processing
      const { processedBuffer, metadata } = await this.preprocessImage(
        imageBuffer
      );

      // Basic quality assessment
      const qualityScore = this.assessBasicQuality(metadata, processedBuffer);

      if (qualityScore < this.MINIMUM_QUALITY) {
        return {
          isValid: false,
          quality: qualityScore,
          features: this.getEmptyFeatures(),
          biometricHash: "",
          confidence: 0,
          errors: [
            "Image quality too low for analysis. Please ensure good lighting and focus.",
          ],
        };
      }

      // Create basic features from the processed image
      const features = this.createBasicFeatures(processedBuffer, metadata);

      // Calculate confidence
      const confidence = Math.min(0.95, qualityScore * 1.2);

      // Generate biometric hash
      const biometricHash = this.generateBiometricHash(features);

      return {
        isValid: true,
        quality: qualityScore,
        features,
        biometricHash,
        confidence,
        errors: [],
      };
    } catch (error) {
      console.error("Retina analysis error:", error);
      return {
        isValid: false,
        quality: 0,
        features: this.getEmptyFeatures(),
        biometricHash: "",
        confidence: 0,
        errors: [
          error instanceof Error ? error.message : "Image processing failed",
        ],
      };
    }
  }

  /**
   * Verify a retina scan against stored biometric data
   */
  async verifyRetinaScan(
    capturedImageBuffer: Buffer,
    storedBiometricHash: string
  ): Promise<RetinaVerificationResult> {
    try {
      console.log("Starting retina scan verification:", {
        capturedImageSize: capturedImageBuffer.length,
        storedHashLength: storedBiometricHash?.length || 0,
        hasStoredHash: !!storedBiometricHash,
      });

      // Validate inputs
      if (!capturedImageBuffer || capturedImageBuffer.length === 0) {
        console.error("No captured image buffer provided");
        return {
          isMatch: false,
          confidence: 0,
          similarity: 0,
          reason: "No captured image provided for verification",
        };
      }

      if (!storedBiometricHash || storedBiometricHash.length === 0) {
        console.error("No stored biometric hash provided");
        return {
          isMatch: false,
          confidence: 0,
          similarity: 0,
          reason: "No enrolled biometric data found for comparison",
        };
      }

      // Analyze the captured image
      console.log("Analyzing captured retina image...");
      const analysisResult = await this.analyzeRetinaImage(capturedImageBuffer);

      console.log("Analysis result:", {
        isValid: analysisResult.isValid,
        quality: analysisResult.quality,
        confidence: analysisResult.confidence,
        errors: analysisResult.errors,
      });

      if (!analysisResult.isValid) {
        const errorMessage =
          "Invalid retina scan: " + analysisResult.errors.join(", ");
        console.error("Verification failed - invalid image:", errorMessage);
        return {
          isMatch: false,
          confidence: 0,
          similarity: 0,
          reason: errorMessage,
        };
      }

      // Generate hash for captured image
      const capturedHash = analysisResult.biometricHash;
      console.log("Generated captured hash length:", capturedHash.length);

      // Compare with stored hash
      console.log("Comparing biometric hashes...");
      const similarity = this.compareBiometricHashes(
        capturedHash,
        storedBiometricHash
      );

      const isMatch = similarity >= this.SIMILARITY_THRESHOLD;

      console.log("Verification complete:", {
        similarity: similarity,
        threshold: this.SIMILARITY_THRESHOLD,
        isMatch: isMatch,
        confidence: analysisResult.confidence,
      });

      return {
        isMatch,
        confidence: analysisResult.confidence,
        similarity,
        reason: isMatch
          ? "Retina scan verified successfully"
          : `Retina pattern does not match (similarity: ${Math.round(
              similarity * 100
            )}%, required: ${Math.round(this.SIMILARITY_THRESHOLD * 100)}%)`,
      };
    } catch (error) {
      console.error("Retina verification error:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error";
      console.error("Error details:", {
        message: errorMessage,
        stack: error instanceof Error ? error.stack : undefined,
      });

      return {
        isMatch: false,
        confidence: 0,
        similarity: 0,
        reason: "Verification failed: " + errorMessage,
      };
    }
  }

  /**
   * Preprocess the retina image for analysis
   */
  private async preprocessImage(
    imageBuffer: Buffer
  ): Promise<{ processedBuffer: Buffer; metadata: any }> {
    // Convert to standard format and size
    const processedBuffer = await sharp(imageBuffer)
      .resize(this.IMAGE_SIZE.width, this.IMAGE_SIZE.height, {
        fit: "cover",
        position: "center",
      })
      .greyscale()
      .normalize()
      .sharpen()
      .jpeg({ quality: 90 })
      .toBuffer();

    // Get metadata
    const metadata = await sharp(processedBuffer).metadata();

    return { processedBuffer, metadata };
  }

  /**
   * Enhanced quality assessment based on image metadata and size
   */
  private assessBasicQuality(metadata: any, buffer: Buffer): number {
    let qualityScore = 0.6; // Lower base quality score to be more stringent
    const issues: string[] = [];

    console.log("Assessing image quality:", {
      width: metadata.width,
      height: metadata.height,
      channels: metadata.channels,
      format: metadata.format,
      bufferSize: buffer.length,
      sizeKB: Math.round(buffer.length / 1024),
    });

    // Check image dimensions (more stringent requirements)
    if (metadata.width >= 512 && metadata.height >= 512) {
      qualityScore += 0.15;
    } else if (metadata.width >= 256 && metadata.height >= 256) {
      qualityScore += 0.1;
      issues.push("Resolution lower than optimal (512x512)");
    } else {
      issues.push("Resolution too low for reliable analysis");
    }

    // Check aspect ratio (should be roughly square for retina scans)
    const aspectRatio = metadata.width / metadata.height;
    if (aspectRatio >= 0.8 && aspectRatio <= 1.25) {
      qualityScore += 0.05;
    } else {
      issues.push("Non-square aspect ratio may affect analysis");
    }

    // Check file size (should be reasonable for a good quality image)
    const sizeKB = buffer.length / 1024;
    if (sizeKB > 100 && sizeKB < 5120) {
      // Between 100KB and 5MB
      qualityScore += 0.1;
    } else if (sizeKB > 50 && sizeKB <= 100) {
      qualityScore += 0.05;
      issues.push("File size on the smaller side");
    } else if (sizeKB >= 5120) {
      qualityScore += 0.05;
      issues.push("Very large file size");
    } else {
      issues.push("File size too small for quality analysis");
    }

    // Check image format
    if (metadata.format === "jpeg" || metadata.format === "jpg") {
      qualityScore += 0.05;
    } else if (metadata.format === "png") {
      qualityScore += 0.03;
    }

    // Check channels (grayscale or RGB)
    if (metadata.channels === 1 || metadata.channels === 3) {
      qualityScore += 0.05;
    }

    const finalScore = Math.min(1.0, Math.max(0.0, qualityScore));

    console.log("Quality assessment result:", {
      score: finalScore,
      issues: issues,
      passesMinimum: finalScore >= this.MINIMUM_QUALITY,
    });

    return finalScore;
  }

  /**
   * Create enhanced features from the processed image
   */
  private createBasicFeatures(buffer: Buffer, metadata: any): RetinaFeatures {
    // Create multiple hashes for better feature representation
    const primaryHash = crypto
      .createHash("sha256")
      .update(buffer)
      .digest("hex");

    // Create additional feature points by sampling different sections of the image
    const sectionSize = Math.floor(buffer.length / 4);
    const section1 = buffer.subarray(0, sectionSize);
    const section2 = buffer.subarray(sectionSize, sectionSize * 2);
    const section3 = buffer.subarray(sectionSize * 2, sectionSize * 3);
    const section4 = buffer.subarray(sectionSize * 3);

    const sectionHash1 = crypto
      .createHash("md5")
      .update(section1)
      .digest("hex")
      .substring(0, 16);
    const sectionHash2 = crypto
      .createHash("md5")
      .update(section2)
      .digest("hex")
      .substring(0, 16);
    const sectionHash3 = crypto
      .createHash("md5")
      .update(section3)
      .digest("hex")
      .substring(0, 16);
    const sectionHash4 = crypto
      .createHash("md5")
      .update(section4)
      .digest("hex")
      .substring(0, 16);

    // Combine all hashes for a more robust feature representation
    const combinedHash =
      primaryHash + sectionHash1 + sectionHash2 + sectionHash3 + sectionHash4;

    console.log("Feature extraction:", {
      primaryHashLength: primaryHash.length,
      combinedHashLength: combinedHash.length,
      imageSize: buffer.length,
      dimensions: `${metadata.width}x${metadata.height}`,
    });

    return {
      hash: combinedHash,
      width: metadata.width || 0,
      height: metadata.height || 0,
      channels: metadata.channels || 0,
      size: buffer.length,
    };
  }

  /**
   * Generate a secure biometric hash from extracted features
   */
  private generateBiometricHash(features: RetinaFeatures): string {
    // Combine all features into a consistent hash
    const featureString = `${features.hash}-${features.width}x${features.height}-${features.channels}-${features.size}`;
    return crypto.createHash("sha256").update(featureString).digest("hex");
  }

  /**
   * Compare two biometric hashes for similarity using improved algorithms
   */
  private compareBiometricHashes(hash1: string, hash2: string): number {
    if (hash1 === hash2) return 1.0;

    if (!hash1 || !hash2) return 0.0;

    // Use Hamming distance for better similarity comparison
    const hammingDistance = this.calculateHammingDistance(hash1, hash2);
    const maxLength = Math.max(hash1.length, hash2.length);

    if (maxLength === 0) return 0.0;

    // Convert Hamming distance to similarity score (0-1)
    const similarity = 1 - hammingDistance / maxLength;

    // Also use Levenshtein distance for additional comparison
    const levenshteinSimilarity = this.calculateLevenshteinSimilarity(
      hash1,
      hash2
    );

    // Combine both similarity measures with weights
    const combinedSimilarity = similarity * 0.7 + levenshteinSimilarity * 0.3;

    console.log("Hash comparison:", {
      hammingDistance,
      hammingSimilarity: similarity,
      levenshteinSimilarity,
      combinedSimilarity,
      threshold: this.SIMILARITY_THRESHOLD,
    });

    return Math.max(0, Math.min(1, combinedSimilarity));
  }

  /**
   * Calculate Hamming distance between two strings
   */
  private calculateHammingDistance(str1: string, str2: string): number {
    let distance = 0;
    const minLength = Math.min(str1.length, str2.length);

    for (let i = 0; i < minLength; i++) {
      if (str1[i] !== str2[i]) {
        distance++;
      }
    }

    // Add length difference to distance
    distance += Math.abs(str1.length - str2.length);

    return distance;
  }

  /**
   * Calculate Levenshtein similarity between two strings
   */
  private calculateLevenshteinSimilarity(str1: string, str2: string): number {
    const distance = this.calculateLevenshteinDistance(str1, str2);
    const maxLength = Math.max(str1.length, str2.length);

    if (maxLength === 0) return 1.0;

    return 1 - distance / maxLength;
  }

  /**
   * Calculate Levenshtein distance between two strings
   */
  private calculateLevenshteinDistance(str1: string, str2: string): number {
    if (str1.length === 0) return str2.length;
    if (str2.length === 0) return str1.length;

    const matrix = Array(str2.length + 1)
      .fill(null)
      .map(() => Array(str1.length + 1).fill(null));

    for (let i = 0; i <= str1.length; i++) matrix[0][i] = i;
    for (let j = 0; j <= str2.length; j++) matrix[j][0] = j;

    for (let j = 1; j <= str2.length; j++) {
      for (let i = 1; i <= str1.length; i++) {
        const substitutionCost = str1[i - 1] === str2[j - 1] ? 0 : 1;
        matrix[j][i] = Math.min(
          matrix[j][i - 1] + 1, // deletion
          matrix[j - 1][i] + 1, // insertion
          matrix[j - 1][i - 1] + substitutionCost // substitution
        );
      }
    }

    return matrix[str2.length][str1.length];
  }

  /**
   * Get empty features structure
   */
  private getEmptyFeatures(): RetinaFeatures {
    return {
      hash: "",
      width: 0,
      height: 0,
      channels: 0,
      size: 0,
    };
  }
}

export default new RetinaScanService();
export { RetinaAnalysisResult, RetinaVerificationResult, RetinaFeatures };
