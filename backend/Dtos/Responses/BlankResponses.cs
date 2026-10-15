namespace Melodizh.Api.Dtos.Responses;

public record AnswerResponse(bool IsCorrect, string CorrectAnswer, string Tense, int Points, int Streak, int BestStreak);
