package com.codenova.backend.document;

import com.codenova.backend.common.error.ApiException;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

/** Validates an uploaded document and extracts its text. Accepts text-based PDF and plain text files. */
@Slf4j
@Component
public class DocumentTextExtractor {

	public static final long MAX_FILE_BYTES = 5L * 1024 * 1024;
	/** Keeps prompts within the model's context window. */
	public static final int MAX_TEXT_CHARS = 20_000;
	private static final int MIN_TEXT_CHARS = 50;
	private static final byte[] PDF_SIGNATURE = "%PDF-".getBytes(StandardCharsets.US_ASCII);

	public ExtractedDocument extract(MultipartFile file) {
		if (file == null || file.isEmpty()) {
			throw ApiException.badRequest("EMPTY_DOCUMENT", "The file is empty.");
		}
		String fileName = safeName(file.getOriginalFilename());
		if (file.getSize() > MAX_FILE_BYTES) {
			throw ApiException.badRequest("FILE_TOO_LARGE", "The file is too large. The limit is 5 MB per file.");
		}
		byte[] bytes;
		try {
			bytes = file.getBytes();
		}
		catch (IOException e) {
			throw ApiException.badRequest("VALIDATION_ERROR", "The file could not be read. Please upload it again.");
		}

		boolean pdf = fileName.toLowerCase(Locale.ROOT).endsWith(".pdf");
		String text;
		if (pdf) {
			if (!startsWith(bytes, PDF_SIGNATURE)) {
				throw ApiException.badRequest("UNSUPPORTED_FILE_TYPE", "This file is not a valid PDF.");
			}
			text = readPdf(bytes);
		}
		else if (fileName.toLowerCase(Locale.ROOT).endsWith(".txt")) {
			if (looksBinary(bytes)) {
				throw ApiException.badRequest("UNSUPPORTED_FILE_TYPE", "This file is not a plain text file.");
			}
			text = new String(bytes, StandardCharsets.UTF_8);
		}
		else {
			throw ApiException.badRequest("UNSUPPORTED_FILE_TYPE", "Only PDF and TXT files are supported.");
		}

		text = normalise(text);
		if (text.isEmpty() && pdf) {
			throw ApiException.badRequest("CV_TEXT_NOT_EXTRACTABLE",
					"We could not read text from this PDF. It may be a scanned image. Upload a text-based PDF.");
		}
		if (text.length() < MIN_TEXT_CHARS) {
			throw ApiException.badRequest("EMPTY_DOCUMENT", "The document has too little text to analyse.");
		}
		boolean truncated = text.length() > MAX_TEXT_CHARS;
		if (truncated) {
			text = text.substring(0, MAX_TEXT_CHARS);
		}
		return new ExtractedDocument(fileName, pdf ? "application/pdf" : "text/plain", bytes, text, truncated,
				sha256(bytes));
	}

	private String readPdf(byte[] bytes) {
		try (PDDocument document = Loader.loadPDF(bytes)) {
			if (document.isEncrypted()) {
				throw ApiException.badRequest("CV_TEXT_NOT_EXTRACTABLE",
						"This PDF is password protected. Upload an unprotected PDF.");
			}
			return new PDFTextStripper().getText(document);
		}
		catch (IOException e) {
			log.warn("PDF could not be parsed: {}", e.getClass().getSimpleName());
			throw ApiException.badRequest("CV_TEXT_NOT_EXTRACTABLE",
					"We could not read this PDF. It may be damaged or password protected.");
		}
	}

	/** Removes control and zero-width characters and collapses whitespace while keeping line breaks. */
	public static String normalise(String text) {
		return text.replace("\r\n", "\n").replace('\r', '\n')
				.replaceAll("[\\p{Cc}&&[^\\n\\t]]", " ")
				.replaceAll("[\\x{200B}-\\x{200F}\\x{2060}\\x{FEFF}]", "")
				.replaceAll("[ \\t\\x{A0}]+", " ")
				.replaceAll(" ?\n ?", "\n")
				.replaceAll("\n{3,}", "\n\n")
				.strip();
	}

	private static String safeName(String original) {
		String name = original == null ? "document" : original.replace('\\', '/');
		name = name.substring(name.lastIndexOf('/') + 1).replaceAll("[\\p{Cc}<>:\"|?*]", "_").strip();
		if (name.isEmpty()) {
			name = "document";
		}
		return name.length() > 150 ? name.substring(name.length() - 150) : name;
	}

	private static boolean startsWith(byte[] bytes, byte[] prefix) {
		if (bytes.length < prefix.length) {
			return false;
		}
		for (int i = 0; i < prefix.length; i++) {
			if (bytes[i] != prefix[i]) {
				return false;
			}
		}
		return true;
	}

	private static boolean looksBinary(byte[] bytes) {
		int limit = Math.min(bytes.length, 2000);
		for (int i = 0; i < limit; i++) {
			if (bytes[i] == 0) {
				return true;
			}
		}
		return false;
	}

	private static String sha256(byte[] bytes) {
		try {
			return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
		}
		catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}
}
