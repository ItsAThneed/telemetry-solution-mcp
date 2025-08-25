/**
 * Validation Utilities Tests
 * 
 * Tests input validation, sanitization, and security screening functions.
 */

const {
  sanitizeUserInput,
  validateTelemetryData,
  handleValidationErrors
} = require('../src/utils/validation');

describe('Validation Utilities', () => {

  describe('sanitizeUserInput', () => {
    it('should remove HTML/XML characters', () => {
      const input = 'Hello <script>alert("xss")</script> world';
      const result = sanitizeUserInput(input);
      expect(result).toBe('Hello scriptalert("xss")/script world');
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
    });

    it('should remove SQL injection characters', () => {
      const input = "Robert'; DROP TABLE users; --";
      const result = sanitizeUserInput(input);
      expect(result).toBe('Robert DROP TABLE users ');
      expect(result).not.toContain("'");
      expect(result).not.toContain(';');
      expect(result).not.toContain('--');
    });

    it('should normalize whitespace', () => {
      const input = 'Multiple   \n\t  spaces    and   tabs';
      const result = sanitizeUserInput(input);
      expect(result).toBe('Multiple spaces and tabs');
    });

    it('should trim whitespace', () => {
      const input = '   padded content   ';
      const result = sanitizeUserInput(input);
      expect(result).toBe('padded content');
    });

    it('should handle empty strings', () => {
      expect(sanitizeUserInput('')).toBe('');
      expect(sanitizeUserInput('   ')).toBe('');
    });

    it('should handle null and undefined', () => {
      expect(sanitizeUserInput(null)).toBe(null);
      expect(sanitizeUserInput(undefined)).toBe(undefined);
    });

    it('should handle non-string inputs', () => {
      expect(sanitizeUserInput(123)).toBe(123);
      expect(sanitizeUserInput(true)).toBe(true);
      expect(sanitizeUserInput({})).toEqual({});
    });

    it('should remove dangerous characters combinations', () => {
      const input = 'Test &lt;script&gt; content &amp; more';
      const result = sanitizeUserInput(input);
      expect(result).not.toContain('&');
    });
  });

  describe('validateTelemetryData', () => {
    it('should sanitize all string fields', () => {
      const data = {
        identity: 'device<script>alert(1)</script>',
        app_name: 'TestApp\'; DROP TABLE apps; --',
        app_version: '1.0.0   \n\t  ',
        user_id: 'user&lt;test&gt;',
        category: 'Button<Press>',
        subcategory: 'Login\'Button',
        data_description: 'User clicked & pressed',
        error_description: 'Error: <script>malicious</script>',
        supporting_data: 'Stack trace\'; DROP TABLE errors; --',
        description: 'User feedback with <dangerous> content'
      };

      const result = validateTelemetryData(data);

      expect(result.identity).toBe('devicescriptalert(1)/script');
      expect(result.app_name).toBe('TestApp DROP TABLE apps ');
      expect(result.app_version).toBe('1.0.0');
      expect(result.user_id).toBe('userlttest');
      expect(result.category).toBe('ButtonPress');
      expect(result.subcategory).toBe('LoginButton');
      expect(result.data_description).toBe('User clicked  pressed');
      expect(result.error_description).toBe('Error: scriptmalicious/script');
      expect(result.supporting_data).toBe('Stack trace DROP TABLE errors ');
      expect(result.description).toBe('User feedback with dangerous content');
    });

    it('should preserve non-string fields', () => {
      const data = {
        identity: 'clean-identity',
        app_name: 'CleanApp',
        number_field: 42,
        boolean_field: true,
        array_field: [1, 2, 3],
        object_field: { key: 'value' }
      };

      const result = validateTelemetryData(data);

      expect(result.identity).toBe('clean-identity');
      expect(result.app_name).toBe('CleanApp');
      expect(result.number_field).toBe(42);
      expect(result.boolean_field).toBe(true);
      expect(result.array_field).toEqual([1, 2, 3]);
      expect(result.object_field).toEqual({ key: 'value' });
    });

    it('should handle missing fields gracefully', () => {
      const data = {
        identity: 'test-identity'
      };

      const result = validateTelemetryData(data);

      expect(result.identity).toBe('test-identity');
      expect(result.app_name).toBeUndefined();
    });

    it('should not modify original object', () => {
      const originalData = {
        identity: 'device<script>',
        app_name: 'TestApp'
      };

      const result = validateTelemetryData(originalData);

      expect(originalData.identity).toBe('device<script>'); // Original unchanged
      expect(result.identity).toBe('devicescript'); // Result sanitized
    });
  });

  describe('SQL Injection Prevention', () => {
    const sqlInjectionAttempts = [
      "'; DROP TABLE users; --",
      "' OR '1'='1",
      "' UNION SELECT * FROM users --",
      "'; INSERT INTO users VALUES ('hacker', 'password'); --",
      "' AND 1=(SELECT COUNT(*) FROM tabname); --"
    ];

    it('should sanitize SQL injection attempts', () => {
      sqlInjectionAttempts.forEach(attempt => {
        const result = sanitizeUserInput(attempt);
        expect(result).not.toContain("'");
        expect(result).not.toContain(';');
        expect(result).not.toContain('--');
      });
    });
  });

  describe('XSS Prevention', () => {
    const xssAttempts = [
      '<script>alert("xss")</script>',
      '<img src="x" onerror="alert(1)">',
      '<svg onload="alert(1)">',
      'javascript:alert("xss")',
      '<iframe src="javascript:alert(1)"></iframe>',
      '<object data="javascript:alert(1)"></object>'
    ];

    it('should sanitize XSS attempts', () => {
      xssAttempts.forEach(attempt => {
        const result = sanitizeUserInput(attempt);
        expect(result).not.toContain('<');
        expect(result).not.toContain('>');
        expect(result).not.toMatch(/on\w+=/); // event handlers
      });
    });
  });

  describe('Length Limits', () => {
    it('should handle very long strings', () => {
      const longString = 'x'.repeat(10000);
      const result = sanitizeUserInput(longString);
      expect(result).toBe(longString); // Should not truncate, just sanitize
    });

    it('should preserve content while sanitizing', () => {
      const content = 'This is normal content with some numbers 123 and symbols !@#$%^*()_+{}[]|:";.,?';
      const result = sanitizeUserInput(content);
      expect(result).toContain('This is normal content');
      expect(result).toContain('123');
      expect(result).toContain('!@#$%^*()_+{}[]|');
      expect(result).not.toContain('"');
      expect(result).not.toContain("'");
      expect(result).not.toContain(';');
    });
  });

  describe('Unicode and Special Characters', () => {
    it('should handle Unicode characters safely', () => {
      const unicode = 'Hello 世界 🌍 café naïve résumé';
      const result = sanitizeUserInput(unicode);
      expect(result).toBe('Hello 世界 🌍 café naïve résumé');
    });

    it('should handle mixed content', () => {
      const mixed = 'Normal text <script>alert(1)</script> 世界 \'; DROP TABLE test; --';
      const result = sanitizeUserInput(mixed);
      expect(result).toBe('Normal text scriptalert(1)/script 世界  DROP TABLE test ');
    });
  });

  describe('Edge Cases', () => {
    it('should handle repeated dangerous patterns', () => {
      const repeated = '<script><script><script>alert(1)</script></script></script>';
      const result = sanitizeUserInput(repeated);
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
    });

    it('should handle nested patterns', () => {
      const nested = '<<script>script>alert(1)<</script>/script>';
      const result = sanitizeUserInput(nested);
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
    });

    it('should handle encoded attempts', () => {
      const encoded = '&lt;script&gt;alert(1)&lt;/script&gt;';
      const result = sanitizeUserInput(encoded);
      expect(result).not.toContain('&');
      expect(result).not.toContain('<');
      expect(result).not.toContain('>');
    });
  });

  describe('Data Type Validation', () => {
    it('should validate integer data values', () => {
      const data = {
        data_type: 'integer',
        data_value: '123',
        category: 'Score'
      };

      const result = validateTelemetryData(data);
      expect(result.data_value).toBe('123');
    });

    it('should validate boolean data values', () => {
      const data = {
        data_type: 'boolean',
        data_value: true,
        category: 'Feature Toggle'
      };

      const result = validateTelemetryData(data);
      expect(result.data_value).toBe(true);
    });

    it('should handle text data values', () => {
      const data = {
        data_type: 'text',
        data_value: 'Some text with <script> content',
        category: 'User Input'
      };

      const result = validateTelemetryData(data);
      expect(result.data_value).toBe('Some text with script content');
    });
  });

  describe('Security Boundary Testing', () => {
    const maliciousInputs = [
      // SQL Injection variations
      "admin'--",
      "admin'/*",
      "' OR 1=1--",
      "' OR 'a'='a",
      "'; EXEC xp_cmdshell('dir'); --",
      "' UNION SELECT NULL,NULL,NULL--",
      
      // XSS variations
      "<script>alert(String.fromCharCode(88,83,83))</script>",
      "<img src=x onerror=alert('XSS')>",
      "<svg/onload=alert('XSS')>",
      "javascript:alert('XSS')",
      
      // Command injection
      "; ls -la ;",
      "| whoami",
      "&& rm -rf /",
      
      // Path traversal
      "../../../etc/passwd",
      "..\\..\\..\\windows\\system32",
      
      // LDAP injection
      "*()|&'",
      "admin)(cn=*",
      
      // NoSQL injection
      "'; return db.users.find(); var dummy='",
      "$where: function() { return true; }"
    ];

    it('should sanitize all malicious input attempts', () => {
      maliciousInputs.forEach(input => {
        const result = sanitizeUserInput(input);
        
        // Should not contain dangerous characters
        expect(result).not.toContain("'");
        expect(result).not.toContain('"');
        expect(result).not.toContain(';');
        expect(result).not.toContain('<');
        expect(result).not.toContain('>');
        expect(result).not.toContain('&');
        
        // Should still have some content (not completely empty)
        if (input.replace(/['";<>&]/g, '').trim().length > 0) {
          expect(result.length).toBeGreaterThan(0);
        }
      });
    });

    it('should preserve legitimate content while removing threats', () => {
      const legitimateWithThreats = [
        'User clicked login button <script>alert(1)</script>',
        'Error occurred: NullPointerException\'; DROP TABLE logs; --',
        'File path: /home/user/documents <img src=x onerror=alert(1)>',
        'JSON data: {"name": "John"} <svg onload=alert(1)>'
      ];

      legitimateWithThreats.forEach(input => {
        const result = sanitizeUserInput(input);
        
        // Should preserve legitimate parts
        if (input.includes('User clicked')) {
          expect(result).toContain('User clicked login button');
        }
        if (input.includes('NullPointerException')) {
          expect(result).toContain('NullPointerException');
        }
        if (input.includes('/home/user')) {
          expect(result).toContain('/home/user/documents');
        }
        if (input.includes('JSON data')) {
          expect(result).toContain('JSON data');
        }
        
        // Should remove threats
        expect(result).not.toContain('<script>');
        expect(result).not.toContain('DROP TABLE');
        expect(result).not.toContain('<img src');
        expect(result).not.toContain('<svg onload');
      });
    });
  });
});