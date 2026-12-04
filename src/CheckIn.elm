port module CheckIn exposing (Model, Question, steppedValue, view)

{-| The morning and evening check-in.

The bridge sends the questions and stores the answers.

-}

import Browser
import Flowers.Field as Field
import Flowers.WaxSeal as WaxSeal
import Html exposing (Html, button, div, form, h2, h3, input, label, p, text)
import Html.Attributes as Attr exposing (attribute, class, disabled, for, id, placeholder, step, type_, value)
import Html.Events exposing (onClick, onInput, onSubmit)
import PansyMark
import Process
import Task


port submit : List { id : String, value : String } -> Cmd msg


port replaceForm : (Flags -> msg) -> Sub msg


port submitted :
    ({ message : String
     , showCard : Bool
     , cardTitle : String
     , emoji : String
     , name : String
     , body : String
     }
     -> msg
    )
    -> Sub msg


type alias Question =
    { id : String
    , section : String
    , label : String
    , kind : String
    , min : Float
    , max : Float
    , step : Float
    , hasMax : Bool
    , placeholder : String
    , value : String
    }


type alias Flags =
    { title : String
    , notice : String
    , medicationToken : String
    , medicationFallback : String
    , questions : List Question
    }


type alias Card =
    { title : String
    , emoji : String
    , name : String
    , body : String
    }


type alias Model =
    { title : String
    , notice : String
    , noticeTick : Int
    , medicationToken : String
    , medicationFallback : String
    , questions : List Question
    , busy : Bool
    , card : Maybe Card
    }


type Msg
    = Edit String String
    | Nudge String Float
    | Submit
    | Replace Flags
    | Answered { message : String, showCard : Bool, cardTitle : String, emoji : String, name : String, body : String }
    | Dismiss Int


main : Program Flags Model Msg
main =
    Browser.element
        { init = init
        , view = view
        , update = update
        , subscriptions = subscriptions
        }


init : Flags -> ( Model, Cmd Msg )
init flags =
    let
        model =
            fromFlags flags 0
    in
    ( model, hideLater model )


fromFlags : Flags -> Int -> Model
fromFlags flags tick =
    { title = flags.title
    , notice = flags.notice
    , noticeTick = tick
    , medicationToken = flags.medicationToken
    , medicationFallback = flags.medicationFallback
    , questions = flags.questions
    , busy = False
    , card = Nothing
    }


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        Edit questionId next ->
            ( { model | questions = setValue questionId next model.questions }, Cmd.none )

        Nudge questionId direction ->
            ( { model | questions = nudge questionId direction model.questions }, Cmd.none )

        Submit ->
            if model.busy then
                ( model, Cmd.none )

            else
                ( { model | busy = True }
                , submit (List.map (\q -> { id = q.id, value = q.value }) model.questions)
                )

        Replace flags ->
            let
                next =
                    fromFlags flags (model.noticeTick + 1)
            in
            ( next, hideLater next )

        Answered result ->
            let
                next =
                    { model
                        | busy = False
                        , notice = result.message
                        , noticeTick = model.noticeTick + 1
                        , card =
                            if result.showCard then
                                Just
                                    { title = result.cardTitle
                                    , emoji = result.emoji
                                    , name = result.name
                                    , body = result.body
                                    }

                            else
                                Nothing
                    }
            in
            ( next, hideLater next )

        Dismiss tick ->
            if tick == model.noticeTick then
                ( { model | notice = "" }, Cmd.none )

            else
                ( model, Cmd.none )


hideLater : Model -> Cmd Msg
hideLater model =
    if model.notice == "" then
        Cmd.none

    else
        Process.sleep 6000 |> Task.perform (\_ -> Dismiss model.noticeTick)


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.batch
        [ replaceForm Replace
        , submitted Answered
        ]


view : Model -> Html Msg
view model =
    form [ class "checkin", onSubmit Submit ]
        (h2 [] [ text model.title ]
            :: List.map (sectionView model) (sections model.questions)
            ++ [ WaxSeal.button [ type_ "submit", disabled model.busy ] PansyMark.view ("Submit " ++ model.title)
               , noticeView model.notice
               , cardView model.card
               ]
        )


sectionView : Model -> ( String, List Question ) -> Html Msg
sectionView model ( title, questions ) =
    div [ class "checkin-card" ]
        (h3 [] [ text title ]
            :: div [ class "checkin-rule" ] []
            :: List.map (questionView model) questions
        )


questionView : Model -> Question -> Html Msg
questionView model question =
    case question.kind of
        "slider" ->
            sliderView question

        "number" ->
            numberView model question

        "textarea" ->
            areaView question

        _ ->
            lineView question


sliderView : Question -> Html Msg
sliderView question =
    div [ class "checkin-slider" ]
        [ label [ class "checkin-label", for (fieldId question) ]
            [ text (question.label ++ ": " ++ question.value) ]
        , input
            [ type_ "range"
            , id (fieldId question)
            , Attr.min (String.fromFloat question.min)
            , Attr.max (String.fromFloat question.max)
            , step (String.fromFloat question.step)
            , value question.value
            , onInput (Edit question.id)
            ]
            []
        ]


numberView : Model -> Question -> Html Msg
numberView model question =
    let
        limits =
            [ type_ "number"
            , id (fieldId question)
            , Attr.min (String.fromFloat question.min)
            , step (String.fromFloat question.step)
            , value question.value
            , onInput (Edit question.id)
            ]
    in
    div []
        [ label [ class "checkin-label", for (fieldId question) ] [ text (shownLabel model question) ]
        , div [ class "checkin-number" ]
            [ Field.input
                (if question.hasMax then
                    Attr.max (String.fromFloat question.max) :: limits

                 else
                    limits
                )
            , div [ class "checkin-step" ]
                [ button [ type_ "button", attribute "aria-label" "Increase", onClick (Nudge question.id 1) ] [ text "↑" ]
                , button [ type_ "button", attribute "aria-label" "Decrease", onClick (Nudge question.id -1) ] [ text "↓" ]
                ]
            ]
        ]


lineView : Question -> Html Msg
lineView question =
    div []
        [ label [ class "checkin-label", for (fieldId question) ] [ text question.label ]
        , Field.input
            [ type_ "text"
            , id (fieldId question)
            , value question.value
            , placeholder question.placeholder
            , onInput (Edit question.id)
            ]
        ]


areaView : Question -> Html Msg
areaView question =
    div []
        [ label [ class "checkin-label", for (fieldId question) ] [ text question.label ]
        , Field.area
            [ id (fieldId question)
            , value question.value
            , placeholder question.placeholder
            , onInput (Edit question.id)
            ]
        ]


noticeView : String -> Html msg
noticeView notice =
    if notice == "" then
        text ""

    else
        p [ class "checkin-toast", attribute "role" "status" ] [ text notice ]


cardView : Maybe Card -> Html msg
cardView card =
    case card of
        Nothing ->
            text ""

        Just likeness ->
            div [ class "checkin-card checkin-result" ]
                [ div [ class "checkin-result-head" ]
                    [ h3 [] [ text likeness.title ]
                    , p [ class "checkin-emoji" ] [ text likeness.emoji ]
                    , p [ class "checkin-name" ] [ text likeness.name ]
                    ]
                , p [] [ text likeness.body ]
                ]


shownLabel : Model -> Question -> String
shownLabel model question =
    if String.contains model.medicationToken question.label then
        String.replace model.medicationToken (medicationName model) question.label

    else
        question.label


medicationName : Model -> String
medicationName model =
    let
        typed =
            model.questions
                |> List.filter (\q -> q.id == "medicationName")
                |> List.head
                |> Maybe.map .value
                |> Maybe.withDefault ""
                |> String.trim
    in
    if typed == "" then
        model.medicationFallback

    else
        typed


fieldId : Question -> String
fieldId question =
    "checkin-" ++ question.id


sections : List Question -> List ( String, List Question )
sections =
    List.foldl insert []


insert : Question -> List ( String, List Question ) -> List ( String, List Question )
insert question sections_ =
    if List.any (\( title, _ ) -> title == question.section) sections_ then
        List.map
            (\( title, questions ) ->
                if title == question.section then
                    ( title, questions ++ [ question ] )

                else
                    ( title, questions )
            )
            sections_

    else
        sections_ ++ [ ( question.section, [ question ] ) ]


setValue : String -> String -> List Question -> List Question
setValue questionId next =
    List.map
        (\question ->
            if question.id == questionId then
                { question | value = next }

            else
                question
        )


nudge : String -> Float -> List Question -> List Question
nudge questionId direction =
    List.map
        (\question ->
            if question.id == questionId then
                { question | value = steppedValue question direction }

            else
                question
        )


steppedValue : Question -> Float -> String
steppedValue question direction =
    let
        current =
            String.toFloat question.value |> Maybe.withDefault question.min

        steps =
            if question.step == 0 then
                0

            else
                round ((current - question.min) / question.step) + round direction

        candidate =
            if question.step == 0 then
                current + direction

            else
                question.min + toFloat steps * question.step
    in
    String.fromFloat (within question candidate)


within : Question -> Float -> Float
within question candidate =
    let
        aboveMin =
            Basics.max question.min candidate
    in
    if question.hasMax && aboveMin > question.max then
        if question.step == 0 then
            question.max

        else
            question.min + toFloat (floor ((question.max - question.min) / question.step)) * question.step

    else
        aboveMin
