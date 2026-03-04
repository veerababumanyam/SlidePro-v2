package agent

import (
	"context"
	"encoding/json"

	"github.com/firebase/genkit/go/ai"
	"github.com/firebase/genkit/go/core"
	"github.com/firebase/genkit/go/genkit"
	"google.golang.org/genai"
)

type DataInput struct {
	Topic   string `json:"topic"`
	CSVData string `json:"csv_data"`
}

type DataOutput struct {
	ExtractedInsights []string `json:"extracted_insights"`
	KeyStatistics     []string `json:"key_statistics"`
}

var DataProcessingFlow *core.Flow[DataInput, *DataOutput, struct{}]

func initDataAgent(g *genkit.Genkit) {
	DataProcessingFlow = genkit.DefineFlow(g, "dataProcessing",
		func(ctx context.Context, input DataInput) (*DataOutput, error) {
			prompt := `You are an expert data analyst. You have been provided with raw CSV data and a presentation topic.
			Topic: ` + input.Topic + `
			CSV Data:
			` + input.CSVData + `
			
			Extract key insights, trends, and authoritative statistics that are highly relevant to the topic to be used in slides.
			Output must be strictly JSON mapped to an object with "extracted_insights" (array of strings) and "key_statistics" (array of strings).`

			response, err := retryGenerate(ctx, g,
				ai.WithModelName("googleai/gemini-2.5-flash"),
				ai.WithPrompt(prompt),
				ai.WithConfig(&genai.GenerateContentConfig{
					Temperature:      genai.Ptr[float32](0.1),
					ResponseMIMEType: "application/json",
				}),
			)
			if err != nil {
				return nil, err
			}

			var out DataOutput
			if err := json.Unmarshal([]byte(response.Text()), &out); err != nil {
				return nil, err
			}
			return &out, nil
		},
	)
}
