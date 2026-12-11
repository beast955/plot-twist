// Run from the project root on a Mac with an available Apple Foundation Models model.
import Foundation
import FoundationModels

struct Prompt {
    let vibe: String
    let kind: String
    let question: String
}

let prompts = [
    Prompt(vibe:"sidequest",kind:"group",question:"The café is closed. What’s our next move?"),
    Prompt(vibe:"sidequest",kind:"friend",question:"What tiny adventure would you trust them with?"),
    Prompt(vibe:"softspot",kind:"group",question:"Which small gesture deserves a place in the credits?"),
    Prompt(vibe:"softspot",kind:"friend",question:"Which small kindness would you give them an award for?"),
    Prompt(vibe:"onaux",kind:"group",question:"The last song is ending. What does our group do?"),
    Prompt(vibe:"onaux",kind:"friend",question:"What earns this friend a permanent place on aux duty?")
]
enum GenerationError: Error { case unavailable, invalidAnswers }
guard case .available = SystemLanguageModel.default.availability else { throw GenerationError.unavailable }
var result: [String: [String: [String]]] = [:]
for prompt in prompts {
    let session = LanguageModelSession(instructions: "Write two short, specific answers for a friendly group-chat game. The reader will tap the answer they like. Use everyday English and a concrete detail. Do not include hashtags, insults, emojis, song lyrics, names, or quotation marks around the answers.")
    var accepted = false
    for _ in 0..<3 {
        let response = try await session.respond(to: "Vibe: \(prompt.vibe). Context: \(prompt.kind == "friend" ? "an anonymous kind award for a friend" : "a friend-group recap"). Answer this question: \(prompt.question) Return exactly two lines separated by a newline, with no bullets or numbering.")
        let answers = response.content.components(separatedBy: .newlines).filter { !$0.trimmingCharacters(in:.whitespacesAndNewlines).isEmpty }.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
        if answers.count == 2 && answers.allSatisfy({ !$0.isEmpty && $0.utf16.count <= 150 && !$0.contains("\n") }) && answers[0] != answers[1] {
            result[prompt.vibe, default: [:]][prompt.kind] = [prompt.question] + answers
            accepted = true
            break
        }
    }
    guard accepted else { throw GenerationError.invalidAnswers }
}
let encoder = JSONEncoder()
encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
let out = URL(fileURLWithPath: "lib/generated-palette.json")
try encoder.encode(result).write(to: out, options:.atomic)
print("Generated six question cards and twelve answers. Review the wording before publishing.")
