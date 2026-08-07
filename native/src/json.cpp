#include "trycode/json.hpp"

#include <charconv>
#include <cmath>
#include <cstdlib>
#include <limits>
#include <utility>

namespace trycode::json {

const Value::Array* Value::array() const { return std::get_if<Array>(&data); }
const Value::Object* Value::object() const { return std::get_if<Object>(&data); }
const std::string* Value::string() const { return std::get_if<std::string>(&data); }
const double* Value::number() const { return std::get_if<double>(&data); }

namespace {

class Parser {
 public:
  explicit Parser(const std::string_view source) : source_(source) {}

  ParseResult run() {
    skip_space();
    auto value = parse_value();
    if (!value) return {std::nullopt, error_};
    skip_space();
    if (position_ != source_.size()) return fail("unexpected characters after JSON value");
    return {std::move(value), std::nullopt};
  }

 private:
  std::string_view source_;
  std::size_t position_{0};
  std::size_t line_{1};
  std::size_t column_{1};
  std::optional<ParseError> error_;

  ParseResult fail(const std::string& message) {
    if (!error_) error_ = ParseError{message, line_, column_};
    return {std::nullopt, error_};
  }

  std::optional<Value> fail_value(const std::string& message) {
    if (!error_) error_ = ParseError{message, line_, column_};
    return std::nullopt;
  }

  [[nodiscard]] char peek() const {
    return position_ < source_.size() ? source_[position_] : '\0';
  }

  char take() {
    if (position_ >= source_.size()) return '\0';
    const char value = source_[position_++];
    if (value == '\n') { ++line_; column_ = 1; }
    else { ++column_; }
    return value;
  }

  void skip_space() {
    while (peek() == ' ' || peek() == '\t' || peek() == '\r' || peek() == '\n') take();
  }

  std::optional<Value> parse_value() {
    skip_space();
    switch (peek()) {
      case '{': return parse_object();
      case '[': return parse_array();
      case '"': {
        auto value = parse_string();
        if (!value) return std::nullopt;
        return Value{std::move(*value)};
      }
      case 't': return parse_literal("true", Value{true});
      case 'f': return parse_literal("false", Value{false});
      case 'n': return parse_literal("null", Value{nullptr});
      default:
        if (peek() == '-' || (peek() >= '0' && peek() <= '9')) return parse_number();
        return fail_value("expected a JSON value");
    }
  }

  std::optional<Value> parse_literal(const std::string_view literal, Value value) {
    for (const char expected : literal) {
      if (take() != expected) return fail_value("invalid JSON literal");
    }
    return value;
  }

  std::optional<std::string> parse_string() {
    if (take() != '"') return std::nullopt;
    std::string output;
    while (position_ < source_.size()) {
      const char value = take();
      if (value == '"') return output;
      if (static_cast<unsigned char>(value) < 0x20U) return fail_string("control character in string");
      if (value != '\\') { output.push_back(value); continue; }
      const char escaped = take();
      switch (escaped) {
        case '"': output.push_back('"'); break;
        case '\\': output.push_back('\\'); break;
        case '/': output.push_back('/'); break;
        case 'b': output.push_back('\b'); break;
        case 'f': output.push_back('\f'); break;
        case 'n': output.push_back('\n'); break;
        case 'r': output.push_back('\r'); break;
        case 't': output.push_back('\t'); break;
        case 'u':
          // Project keys and source are UTF-8. Preserve JSON unicode escapes in a
          // stable textual form until the asset compiler needs decoded codepoints.
          output += "\\u";
          for (int index = 0; index < 4; ++index) {
            const char digit = take();
            const bool hexadecimal = (digit >= '0' && digit <= '9') ||
              (digit >= 'a' && digit <= 'f') || (digit >= 'A' && digit <= 'F');
            if (!hexadecimal) return fail_string("invalid unicode escape");
            output.push_back(digit);
          }
          break;
        default: return fail_string("invalid string escape");
      }
    }
    return fail_string("unterminated string");
  }

  std::optional<std::string> fail_string(const std::string& message) {
    fail_value(message);
    return std::nullopt;
  }

  std::optional<Value> parse_number() {
    const std::size_t start = position_;
    if (peek() == '-') take();
    if (peek() == '0') take();
    else {
      if (peek() < '1' || peek() > '9') return fail_value("invalid number");
      while (peek() >= '0' && peek() <= '9') take();
    }
    if (peek() == '.') {
      take();
      if (peek() < '0' || peek() > '9') return fail_value("invalid number fraction");
      while (peek() >= '0' && peek() <= '9') take();
    }
    if (peek() == 'e' || peek() == 'E') {
      take();
      if (peek() == '+' || peek() == '-') take();
      if (peek() < '0' || peek() > '9') return fail_value("invalid number exponent");
      while (peek() >= '0' && peek() <= '9') take();
    }
    const std::string number(source_.substr(start, position_ - start));
    char* end = nullptr;
    const double value = std::strtod(number.c_str(), &end);
    if (end != number.c_str() + number.size() || !std::isfinite(value)) return fail_value("number is out of range");
    return Value{value};
  }

  std::optional<Value> parse_array() {
    take();
    Value::Array values;
    skip_space();
    if (peek() == ']') { take(); return Value{std::move(values)}; }
    while (true) {
      auto value = parse_value();
      if (!value) return std::nullopt;
      values.push_back(std::move(*value));
      skip_space();
      const char separator = take();
      if (separator == ']') return Value{std::move(values)};
      if (separator != ',') return fail_value("expected ',' or ']' in array");
      skip_space();
    }
  }

  std::optional<Value> parse_object() {
    take();
    Value::Object values;
    skip_space();
    if (peek() == '}') { take(); return Value{std::move(values)}; }
    while (true) {
      if (peek() != '"') return fail_value("expected string key in object");
      auto key = parse_string();
      if (!key) return std::nullopt;
      skip_space();
      if (take() != ':') return fail_value("expected ':' after object key");
      auto value = parse_value();
      if (!value) return std::nullopt;
      const bool inserted = values.emplace(std::move(*key), std::move(*value)).second;
      if (!inserted) return fail_value("duplicate object key");
      skip_space();
      const char separator = take();
      if (separator == '}') return Value{std::move(values)};
      if (separator != ',') return fail_value("expected ',' or '}' in object");
      skip_space();
    }
  }
};

}  // namespace

ParseResult parse(const std::string_view source) { return Parser(source).run(); }

}  // namespace trycode::json
